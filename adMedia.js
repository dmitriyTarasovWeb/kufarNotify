'use strict';

const { EMPTY_IMAGE_URL, FILE_SIZE_UNITS, PHOTO_PROCESSING_CONSTANTS } = require('./constants.js');
const { getRuntimeNumber } = require('./runtimeConstants');

const photoPromises = new WeakMap();
const IMAGE_TOO_LARGE = Symbol('image-too-large');
const runtime = (key, fallback) => getRuntimeNumber(key, fallback);
const maxImageBytes = () => runtime('adImageMaxSizeMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE;
const downloadTimeoutMs = () => runtime('adImageDownloadTimeoutMs');
const collageTileWidth = () => runtime('collageTileWidthPx');
const collageTileHeight = () => runtime('collageTileHeightPx');
const collageGap = () => runtime('collageGapPx');
const collageTileQuality = () => runtime('collageTileQuality');
const collageOutputQuality = () => runtime('collageOutputQuality');
const collageChromaSubsampling = PHOTO_PROCESSING_CONSTANTS.COLLAGE_TILE_CHROMA_SUBSAMPLING;
const collageMaxColumns = () => runtime('collageMaxColumns');
const collagePrepareConcurrency = () => runtime('collagePrepareConcurrency');
const maxActiveCollages = () => runtime('maxActiveCollages');
const collageImageWorkers = () => runtime('collageImageWorkers');
const maxTelegramPhotoBytes = () => runtime('telegramPhotoMaxBytes');
const maxTelegramDimensionSum = () => runtime('telegramPhotoMaxDimensionSum');
const maxSharpInputPixels = () => runtime('maxSharpInputPixels');

let activeCollages = 0;
const collageWaiters = [];
const sharp = require('sharp');
sharp.cache(false);
sharp.concurrency(runtime('imageSharpConcurrency'));

function getSharp() {
    return sharp;
}

async function withCollageSlot(operation) {
    if (activeCollages < maxActiveCollages()) {
        activeCollages++;
    } else {
        await new Promise(resolve => collageWaiters.push(resolve));
    }

    try {
        return await operation();
    } finally {
        const next = collageWaiters.shift();
        if (next) next();
        else activeCollages--;
    }
}

const getImageUrl = image => {
    if (typeof image === 'string') return image;
    return image && typeof image.media === 'string' ? image.media : '';
};

async function downloadImage(url) {
    sharp.concurrency(runtime('imageSharpConcurrency'));
    if (!/^https?:\/\//i.test(url)) return null;

    try {
        const response = await fetch(url, {
            method: 'GET',
            redirect: 'follow',
            signal: AbortSignal.timeout(downloadTimeoutMs()),
            headers: { 'user-agent': 'KufarNotify/2.0' }
        });
        if (!response.ok) return null;

        const contentLength = Number(response.headers.get('content-length'));
        if (Number.isFinite(contentLength) && contentLength > maxImageBytes()) return IMAGE_TOO_LARGE;

        const buffer = Buffer.from(await response.arrayBuffer());
        if (!buffer.length) return null;
        if (buffer.length > maxImageBytes()) return IMAGE_TOO_LARGE;
        return buffer;
    } catch (error) {
        console.warn('[adMedia] Не удалось скачать фотографию объявления:', error.message);
        return null;
    }
}

/**
 * Telegram accepts photos only within its upload size and dimension limits.
 * Always re-encode downloaded images locally instead of asking Telegram to
 * fetch the original Kufar URL (which was the cause of most 413/502 failures).
 */
async function fitTelegramPhotoSize(sharpLib, imageBuffer) {
    if (!Buffer.isBuffer(imageBuffer) || !imageBuffer.length) return null;

    const imageOptions = {
        failOn: 'none',
        limitInputPixels: maxSharpInputPixels()
    };
    const metadata = await sharpLib(imageBuffer, imageOptions).metadata();
    if (!metadata.width || !metadata.height) return null;

    const maxDimensionSum = maxTelegramDimensionSum();
    const initialScale = Math.min(1, maxDimensionSum / (metadata.width + metadata.height));
    const minDimension = runtime('telegramPhotoMinDimensionPx');
    let currentWidth = Math.max(minDimension, Math.floor(metadata.width * initialScale));
    let currentHeight = Math.max(minDimension, Math.floor(metadata.height * initialScale));
    let quality = runtime('telegramPhotoJpegQuality');
    let result = null;

    for (let attempt = 0; attempt < runtime('telegramPhotoResizeAttempts'); attempt++) {
        result = await sharpLib(imageBuffer, imageOptions)
            .rotate()
            .resize({
                width: currentWidth,
                height: currentHeight,
                fit: 'inside',
                withoutEnlargement: true
            })
            .flatten({ background: { r: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, g: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, b: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE } })
            .jpeg({ quality, chromaSubsampling: PHOTO_PROCESSING_CONSTANTS.JPEG_CHROMA_SUBSAMPLING, mozjpeg: true })
            .toBuffer();

        const outputMetadata = await sharpLib(result, { failOn: 'none' }).metadata();
        const validDimensions = outputMetadata.width && outputMetadata.height &&
            outputMetadata.width + outputMetadata.height <= maxDimensionSum;
        if (result.length <= maxTelegramPhotoBytes() && validDimensions) return result;

        const byteScale = result.length > maxTelegramPhotoBytes()
            ? Math.sqrt(maxTelegramPhotoBytes() / result.length) * runtime('telegramPhotoScaleSafetyFactor')
            : 1;
        const scale = Math.min(runtime('telegramPhotoScaleHeadroom'), byteScale);
        currentWidth = Math.max(minDimension, Math.floor(currentWidth * scale));
        currentHeight = Math.max(minDimension, Math.floor(currentHeight * scale));
        quality = Math.max(runtime('telegramPhotoMinimumJpegQuality'), quality - runtime('telegramPhotoJpegQualityStep'));
    }

    return result && result.length <= maxTelegramPhotoBytes() ? result : null;
}

async function resizeTilesForTelegram(sharpLib, tileBuffers, tileWidth, tileHeight) {
    let nextIndex = 0;
    const workerCount = Math.min(collageImageWorkers(), tileBuffers.length);

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < tileBuffers.length) {
            const index = nextIndex++;
            tileBuffers[index] = await sharpLib(tileBuffers[index], { failOn: 'none' })
                .resize(tileWidth, tileHeight, { fit: 'fill' })
                .jpeg({ quality: collageTileQuality(), chromaSubsampling: collageChromaSubsampling })
                .toBuffer();
        }
    }));
}

async function createCollageInternal(imageUrls) {
    const sharpLib = getSharp();
    sharpLib.concurrency(runtime('imageSharpConcurrency'));
    const tileBuffers = new Array(imageUrls.length);
    let nextIndex = 0;
    const workerCount = Math.min(collageImageWorkers(), imageUrls.length);

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < imageUrls.length) {
            const index = nextIndex++;
            const originalBuffer = await downloadImage(imageUrls[index]);
            if (!Buffer.isBuffer(originalBuffer)) continue;

            try {
                const tileBuffer = await sharpLib(originalBuffer, {
                    failOn: 'none',
                    limitInputPixels: maxSharpInputPixels()
                })
                    .rotate()
                    .resize(collageTileWidth(), collageTileHeight(), {
                        fit: 'contain',
                        background: { r: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, g: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, b: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, alpha: 1 }
                    })
                    .flatten({ background: { r: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, g: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE, b: PHOTO_PROCESSING_CONSTANTS.WHITE_CHANNEL_VALUE } })
                    .jpeg({ quality: collageTileQuality(), chromaSubsampling: collageChromaSubsampling })
                    .toBuffer();
                if (tileBuffer.length) tileBuffers[index] = tileBuffer;
            } catch (error) {
                console.warn('[adMedia] Не удалось подготовить фото для коллажа:', error.message);
            }
        }
    }));

    const composites = tileBuffers.filter(Boolean);
    if (!composites.length) return null;
    if (composites.length === 1) return fitTelegramPhotoSize(sharpLib, composites[0]);

    const columns = Math.min(
        collageMaxColumns(),
        Math.max(PHOTO_PROCESSING_CONSTANTS.MIN_COLLAGE_COLUMNS, Math.ceil(Math.sqrt(composites.length * runtime('collageAspectRatioBias'))))
    );
    const rows = Math.ceil(composites.length / columns);
    const baseWidth = columns * collageTileWidth() + (columns + 1) * collageGap();
    const baseHeight = rows * collageTileHeight() + (rows + 1) * collageGap();
    const dimensionScale = Math.min(1, maxTelegramDimensionSum() / (baseWidth + baseHeight));

    const tileWidth = Math.max(1, Math.floor(collageTileWidth() * dimensionScale));
    const tileHeight = Math.max(1, Math.floor(collageTileHeight() * dimensionScale));
    const width = columns * tileWidth + (columns + 1) * collageGap();
    const height = rows * tileHeight + (rows + 1) * collageGap();

    if (dimensionScale < 1) await resizeTilesForTelegram(sharpLib, composites, tileWidth, tileHeight);

    const positionedComposites = composites.map((input, index) => ({
        input,
        left: collageGap() + (index % columns) * (tileWidth + collageGap()),
        top: collageGap() + Math.floor(index / columns) * (tileHeight + collageGap())
    }));

    const collageBuffer = await sharpLib({
        create: {
            width,
            height,
            channels: PHOTO_PROCESSING_CONSTANTS.RGB_CHANNEL_COUNT,
            background: { r: PHOTO_PROCESSING_CONSTANTS.COLLAGE_BACKGROUND_CHANNEL_VALUE, g: PHOTO_PROCESSING_CONSTANTS.COLLAGE_BACKGROUND_CHANNEL_VALUE, b: PHOTO_PROCESSING_CONSTANTS.COLLAGE_BACKGROUND_CHANNEL_VALUE }
        }
    })
        .composite(positionedComposites)
        .jpeg({ quality: collageOutputQuality(), chromaSubsampling: PHOTO_PROCESSING_CONSTANTS.JPEG_CHROMA_SUBSAMPLING, mozjpeg: true })
        .toBuffer();

    return fitTelegramPhotoSize(sharpLib, collageBuffer);
}

async function createCollage(imageUrls) {
    return withCollageSlot(() => createCollageInternal(imageUrls));
}

async function buildTelegramPhoto(ad) {
    const images = Array.isArray(ad && ad.img) ? ad.img : [];
    const imageUrls = images.map(getImageUrl).filter(Boolean);
    if (!imageUrls.length) return EMPTY_IMAGE_URL;

    const sharpLib = getSharp();
    sharpLib.concurrency(runtime('imageSharpConcurrency'));

    if (imageUrls.length === 1) {
        const sourceBuffer = await downloadImage(imageUrls[0]);
        if (sourceBuffer === IMAGE_TOO_LARGE) {
            console.warn('[adMedia] Исходное фото превышает настроенный предел загрузки; пропускаю фото вместо отправки потенциально слишком большого оригинала.');
            return null;
        }
        if (Buffer.isBuffer(sourceBuffer)) {
            try {
                const processed = await fitTelegramPhotoSize(sharpLib, sourceBuffer);
                if (processed) return processed;
                console.warn('[adMedia] Фото превышает лимиты Telegram даже после сжатия.');
                return null;
            } catch (error) {
                console.warn('[adMedia] Не удалось сжать фото объявления:', error.message);
                return null;
            }
        }
        return imageUrls[0];
    }

    try {
        const collage = await createCollage(imageUrls);
        if (collage) return collage;
    } catch (error) {
        console.error('Не удалось создать коллаж фотографий объявления:', error.message);
    }

    // If collage creation fails, at least try to send a locally compressed first photo.
    const firstImage = await downloadImage(imageUrls[0]);
    if (firstImage === IMAGE_TOO_LARGE) return null;
    if (Buffer.isBuffer(firstImage)) {
        try {
            const processed = await fitTelegramPhotoSize(sharpLib, firstImage);
            if (processed) return processed;
            return null;
        } catch (error) {
            console.warn('[adMedia] Не удалось подготовить резервное фото объявления:', error.message);
            return null;
        }
    }
    return imageUrls[0] || EMPTY_IMAGE_URL;
}

function getAdTelegramPhoto(ad) {
    if (!ad || typeof ad !== 'object') return Promise.resolve(EMPTY_IMAGE_URL);

    if (!photoPromises.has(ad)) {
        photoPromises.set(ad, buildTelegramPhoto(ad).catch(error => {
            console.error('Ошибка подготовки фотографии объявления:', error.message);
            return null;
        }));
    }
    return photoPromises.get(ad);
}

async function prepareAdTelegramPhotos(ads, concurrency = collagePrepareConcurrency()) {
    const list = Array.isArray(ads) ? ads : [];
    let nextIndex = 0;
    const requestedConcurrency = Number.isFinite(Number(concurrency))
        ? Math.max(1, Math.floor(Number(concurrency)))
        : collagePrepareConcurrency();
    const workerCount = Math.min(collagePrepareConcurrency(), requestedConcurrency, list.length);

    await Promise.all(Array.from({ length: workerCount }, async () => {
        while (nextIndex < list.length) {
            const ad = list[nextIndex++];
            await getAdTelegramPhoto(ad);
        }
    }));
}

module.exports = {
    getAdTelegramPhoto,
    prepareAdTelegramPhotos,
    fitTelegramPhotoSize
};
