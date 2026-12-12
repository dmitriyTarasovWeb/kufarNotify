'use strict';

const { EMPTY_IMAGE_URL } = require('./constants.js');

const photoPromises = new WeakMap();
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 15000;

const COLLAGE_TILE_WIDTH = 960;
const COLLAGE_TILE_HEIGHT = 1280;
const COLLAGE_GAP = 0;
const COLLAGE_TILE_QUALITY = 96;
const COLLAGE_OUTPUT_QUALITY = 96;
const COLLAGE_CHROMA_SUBSAMPLING = '4:4:4';
const COLLAGE_MAX_COLUMNS = 3;

const COLLAGE_PREPARE_CONCURRENCY = 2;
const MAX_ACTIVE_COLLAGES = 1;
const COLLAGE_IMAGE_WORKERS = 2;

const MAX_TELEGRAM_PHOTO_BYTES = 9500000;
const MAX_TELEGRAM_DIMENSION_SUM = 9800;

let sharpInstance;
let activeCollages = 0;
const collageWaiters = [];

const sharp = require('sharp');
sharp.cache(false);     
sharp.concurrency(1);

function getSharp() {
    if (!sharpInstance) sharpInstance = require('sharp');
    return sharpInstance;
}

async function withCollageSlot(operation) {
    if (activeCollages < MAX_ACTIVE_COLLAGES) {
        activeCollages++;
    } else {
        await new Promise(resolve => collageWaiters.push(resolve));
    }

    try {
        return await operation();
    } finally {
        // Передаём освободившийся слот следующей задаче, не уменьшая
        // счётчик активных задач и не создавая окна для лишнего запуска.
        const next = collageWaiters.shift();
        if (next) {
            next();
        } else {
            activeCollages--;
        }
    }
}

const getImageUrl = image => {
    if (typeof image === 'string') return image;
    return image && typeof image.media === 'string' ? image.media : '';
};

async function downloadImage(url) {
    if (!/^https?:\/\//i.test(url)) return null;

    try {
        const response = await fetch(url, {
            method: 'GET',
            signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
            headers: { 'user-agent': 'KufarNotify/1.0' }
        });

        if (!response.ok) return null;

        const contentLength = Number(response.headers.get('content-length'));
        if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) return null;

        const buffer = Buffer.from(await response.arrayBuffer());
        if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
        return buffer;
    } catch (_) {
        return null;
    }
}

async function resizeTilesForTelegram(sharp, tileBuffers, tileWidth, tileHeight) {
    let nextIndex = 0;
    const workerCount = Math.min(COLLAGE_IMAGE_WORKERS, tileBuffers.length);

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < tileBuffers.length) {
            const index = nextIndex++;
            tileBuffers[index] = await sharp(tileBuffers[index], { failOn: 'none' })
                .resize(tileWidth, tileHeight, { fit: 'fill' })
                .jpeg({
                    quality: COLLAGE_TILE_QUALITY,
                    chromaSubsampling: COLLAGE_CHROMA_SUBSAMPLING
                })
                .toBuffer();
        }
    }));
}

async function fitTelegramPhotoSize(sharp, imageBuffer, width, height) {
    if (imageBuffer.length <= MAX_TELEGRAM_PHOTO_BYTES) return imageBuffer;

    let result = await sharp(imageBuffer)
        .jpeg({ quality: 92, chromaSubsampling: '4:2:0' })
        .toBuffer();

    let currentWidth = width;
    let currentHeight = height;

    for (let attempt = 0; result.length > MAX_TELEGRAM_PHOTO_BYTES && attempt < 3; attempt++) {
        const scale = Math.min(
            0.95,
            Math.sqrt(MAX_TELEGRAM_PHOTO_BYTES / result.length) * 0.92
        );

        currentWidth = Math.max(320, Math.floor(currentWidth * scale));
        currentHeight = Math.max(320, Math.floor(currentHeight * scale));

        result = await sharp(result)
            .resize(currentWidth, currentHeight, { fit: 'fill' })
            .jpeg({ quality: 92, chromaSubsampling: '4:2:0' })
            .toBuffer();
    }

    return result.length <= MAX_TELEGRAM_PHOTO_BYTES ? result : null;
}

async function createCollageInternal(imageUrls) {
    const sharp = getSharp();
    const tileBuffers = new Array(imageUrls.length);
    let nextIndex = 0;
    let successfulCount = 0;
    let onlyOriginalBuffer = null;

    const workerCount = Math.min(COLLAGE_IMAGE_WORKERS, imageUrls.length);

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < imageUrls.length) {
            const index = nextIndex++;
            let originalBuffer = await downloadImage(imageUrls[index]);
            if (!originalBuffer) continue;

            try {
                const tileBuffer = await sharp(originalBuffer, {
                    failOn: 'none',
                    limitInputPixels: 60000000
                })
                    .rotate()
                    .resize(COLLAGE_TILE_WIDTH, COLLAGE_TILE_HEIGHT, {
                        fit: 'contain',
                        background: { r: 255, g: 255, b: 255, alpha: 1 }
                    })
                    .jpeg({
                        quality: COLLAGE_TILE_QUALITY,
                        chromaSubsampling: COLLAGE_CHROMA_SUBSAMPLING
                    })
                    .toBuffer();
                originalBuffer = null; 
                if (!tileBuffer.length) continue;

                tileBuffers[index] = tileBuffer;
                successfulCount++;

                if (successfulCount === 1) {
                    onlyOriginalBuffer = originalBuffer;
                } else {
                    onlyOriginalBuffer = null;
                }
            } catch (_) {
            } finally {
                originalBuffer = null;
            }
        }
    }));

    const composites = tileBuffers.filter(Boolean);

    if (!composites.length) return imageUrls[0] || EMPTY_IMAGE_URL;
    if (composites.length === 1) return onlyOriginalBuffer || composites[0];

    const columns = Math.min(
        COLLAGE_MAX_COLUMNS,
        Math.max(2, Math.ceil(Math.sqrt(composites.length * 1.35)))
    );
    const rows = Math.ceil(composites.length / columns);

    const baseWidth = columns * COLLAGE_TILE_WIDTH + (columns + 1) * COLLAGE_GAP;
    const baseHeight = rows * COLLAGE_TILE_HEIGHT + (rows + 1) * COLLAGE_GAP;
    const dimensionScale = Math.min(
        1,
        MAX_TELEGRAM_DIMENSION_SUM / (baseWidth + baseHeight)
    );

    const tileWidth = Math.max(1, Math.floor(COLLAGE_TILE_WIDTH * dimensionScale));
    const tileHeight = Math.max(1, Math.floor(COLLAGE_TILE_HEIGHT * dimensionScale));
    const width = columns * tileWidth + (columns + 1) * COLLAGE_GAP;
    const height = rows * tileHeight + (rows + 1) * COLLAGE_GAP;

    if (dimensionScale < 1) {
        await resizeTilesForTelegram(sharp, composites, tileWidth, tileHeight);
    }

    const positionedComposites = composites.map((input, index) => ({
        input,
        left: COLLAGE_GAP + (index % columns) * (tileWidth + COLLAGE_GAP),
        top: COLLAGE_GAP + Math.floor(index / columns) * (tileHeight + COLLAGE_GAP)
    }));

    const collageBuffer = await sharp({
        create: {
            width,
            height,
            channels: 3,
            background: { r: 245, g: 245, b: 245 }
        }
    })
        .composite(positionedComposites)
        .jpeg({
            quality: COLLAGE_OUTPUT_QUALITY,
            chromaSubsampling: COLLAGE_CHROMA_SUBSAMPLING
        })
        .toBuffer();

    const telegramReadyBuffer = await fitTelegramPhotoSize(
        sharp,
        collageBuffer,
        width,
        height
    );

    return telegramReadyBuffer || imageUrls[0] || EMPTY_IMAGE_URL;
}

async function createCollage(imageUrls) {
    return withCollageSlot(() => createCollageInternal(imageUrls));
}

async function buildTelegramPhoto(ad) {
    const images = Array.isArray(ad && ad.img) ? ad.img : [];
    const imageUrls = images.map(getImageUrl).filter(Boolean);

    if (!imageUrls.length) return EMPTY_IMAGE_URL;
    if (imageUrls.length === 1) return imageUrls[0];

    try {
        return await createCollage(imageUrls);
    } catch (error) {
        console.error('Не удалось создать коллаж фотографий объявления:', error.message);
        return imageUrls[0] || EMPTY_IMAGE_URL;
    }
}

function getAdTelegramPhoto(ad) {
    if (!ad || typeof ad !== 'object') return Promise.resolve(EMPTY_IMAGE_URL);

    if (!photoPromises.has(ad)) {
        photoPromises.set(ad, buildTelegramPhoto(ad).catch(error => {
            console.error('Ошибка подготовки фотографии объявления:', error.message);
            return getImageUrl((ad.img || [])[0]) || EMPTY_IMAGE_URL;
        }));
    }

    return photoPromises.get(ad);
}

async function prepareAdTelegramPhotos(ads, concurrency = COLLAGE_PREPARE_CONCURRENCY) {
    const list = Array.isArray(ads) ? ads : [];
    let nextIndex = 0;
    const requestedConcurrency = Number.isFinite(Number(concurrency))
        ? Math.max(1, Math.floor(Number(concurrency)))
        : COLLAGE_PREPARE_CONCURRENCY;
    const workerCount = Math.min(
        COLLAGE_PREPARE_CONCURRENCY,
        requestedConcurrency,
        list.length
    );

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < list.length) {
            const ad = list[nextIndex++];
            await getAdTelegramPhoto(ad);
        }
    }));
}

module.exports = {
    getAdTelegramPhoto,
    prepareAdTelegramPhotos
};
