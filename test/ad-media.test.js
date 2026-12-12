'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const sharp = require('sharp');
const { setRuntimeConstantsProvider } = require('../runtimeConstants');

setRuntimeConstantsProvider(() => ({
    adImageMaxSizeMb: 32,
    adImageDownloadTimeoutMs: 5000,
    collageTileWidthPx: 800,
    collageTileHeightPx: 800,
    collageGapPx: 8,
    collageTileQuality: 80,
    collageOutputQuality: 80,
    collageMaxColumns: 3,
    collagePrepareConcurrency: 2,
    maxActiveCollages: 1,
    collageImageWorkers: 2,
    collageAspectRatioBias: 1.35,
    imageSharpConcurrency: 1,
    telegramPhotoMaxBytes: 250000,
    telegramPhotoMaxDimensionSum: 1600,
    telegramPhotoJpegQuality: 85,
    telegramPhotoMinDimensionPx: 64,
    telegramPhotoResizeAttempts: 6,
    telegramPhotoMinimumJpegQuality: 40,
    telegramPhotoJpegQualityStep: 8,
    telegramPhotoScaleHeadroom: 0.9,
    telegramPhotoScaleSafetyFactor: 0.9,
    maxSharpInputPixels: 60000000
}));

const { getAdTelegramPhoto } = require('../adMedia');

async function makeImageServer(t) {
    const imageBuffer = await sharp({
        create: {
            width: 4000,
            height: 3000,
            channels: 3,
            background: { r: 40, g: 110, b: 180 }
        }
    }).jpeg({ quality: 100 }).toBuffer();

    const server = http.createServer((request, response) => {
        response.writeHead(200, {
            'content-type': 'image/jpeg',
            'content-length': imageBuffer.length
        });
        response.end(imageBuffer);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}/ad-photo.jpg`;
}

test('single Kufar photo is downloaded and locally resized under Telegram limits', async t => {
    const url = await makeImageServer(t);
    const photo = await getAdTelegramPhoto({ img: [{ media: url }] });
    assert.ok(Buffer.isBuffer(photo), 'photo must be sent as a local upload, not as a remote URL');
    assert.ok(photo.length <= 250000);
    const metadata = await sharp(photo).metadata();
    assert.ok(metadata.width + metadata.height <= 1600);
    assert.equal(metadata.format, 'jpeg');
});

test('multiple Kufar photos are composed into a Telegram-safe local collage', async t => {
    const url = await makeImageServer(t);
    const photo = await getAdTelegramPhoto({ img: [{ media: url }, { media: url }] });
    assert.ok(Buffer.isBuffer(photo), 'collage must be uploaded as a local file');
    assert.ok(photo.length <= 250000);
    const metadata = await sharp(photo).metadata();
    assert.ok(metadata.width + metadata.height <= 1600);
    assert.equal(metadata.format, 'jpeg');
});
