'use strict';

const { EMPTY_IMAGE_URL } = require('./constants.js');

const photoPromises = new WeakMap();
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 15000;


// Настройки качества и разрешения коллажа
function getEnvNumber(name, fallback, min, max) {
    const value = Number.parseInt(process.env[name], 10);

    if (!Number.isFinite(value)) return fallback;

    return Math.min(max, Math.max(min, value));
}


const COLLAGE_TILE_WIDTH = 960;
const COLLAGE_TILE_HEIGHT = 1280;
const COLLAGE_GAP = 0;
const COLLAGE_TILE_QUALITY = 100;
const COLLAGE_OUTPUT_QUALITY = 100;
const COLLAGE_MAX_COLUMNS = 3;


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

async function createCollage(imageUrls) {
    const downloaded = new Array(imageUrls.length);
    let nextIndex = 0;
    const downloadWorkers = Math.min(4, imageUrls.length);
    await Promise.all(Array.from({ length: downloadWorkers }, async () => {
        while (nextIndex < imageUrls.length) {
            const index = nextIndex++;
            downloaded[index] = await downloadImage(imageUrls[index]);
        }
    }));
    const buffers = downloaded.filter(Boolean);

    if (!buffers.length) return imageUrls[0] || EMPTY_IMAGE_URL;
    if (buffers.length === 1) return buffers[0];

    // Sharp is loaded only when a real collage is needed.
    const sharp = require('sharp');
    const columns = Math.min(
        COLLAGE_MAX_COLUMNS,
        Math.max(2, Math.ceil(Math.sqrt(buffers.length * 1.35)))
    );

    const rows = Math.ceil(buffers.length / columns);

    const tileWidth = COLLAGE_TILE_WIDTH;
    const tileHeight = COLLAGE_TILE_HEIGHT;
    const gap = COLLAGE_GAP;
    const width = columns * tileWidth + (columns + 1) * gap;
    const height = rows * tileHeight + (rows + 1) * gap;

    const composites = await Promise.all(buffers.map(async (buffer, index) => ({
        input: await sharp(buffer, { failOn: 'none', limitInputPixels: 60000000 })
            .rotate()
            .resize(tileWidth, tileHeight, {
                fit: 'contain',
                background: { r: 255, g: 255, b: 255, alpha: 1 }
            })
            .jpeg({
                quality: COLLAGE_TILE_QUALITY,
                mozjpeg: true
            })
            .toBuffer(),
        left: gap + (index % columns) * (tileWidth + gap),
        top: gap + Math.floor(index / columns) * (tileHeight + gap)
    })));

    return sharp({
        create: {
            width,
            height,
            channels: 3,
            background: { r: 245, g: 245, b: 245 }
        }
    })
        .composite(composites)
        .jpeg({
            quality: COLLAGE_OUTPUT_QUALITY,
            mozjpeg: true
        })
        .toBuffer();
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

async function prepareAdTelegramPhotos(ads, concurrency = 3) {
    const list = Array.isArray(ads) ? ads : [];
    let nextIndex = 0;
    const workerCount = Math.min(Math.max(1, concurrency), list.length);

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
