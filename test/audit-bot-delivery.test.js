'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuditBotDelivery } = require('../auditBotDelivery');

function makeDelivery(overrides = {}) {
    const sent = [];
    const logs = [];
    const bot = {
        async sendMessage(chatId, text, options) {
            sent.push({ type: 'text', chatId, text, options });
            return { message_id: sent.length };
        },
        async sendPhoto(chatId, photo, options) {
            sent.push({ type: 'photo', chatId, photo, options });
            return { message_id: sent.length };
        }
    };
    const defaults = {
        getBot: () => bot,
        getRuntimeNumber: key => ({ maxAdDescriptionLength: 80, maxAdNotificationLength: 500 }[key]),
        getAdTelegramPhoto: async () => Buffer.from('fake-image'),
        sendPhotoWithRetry: async (targetBot, chatId, photo, options) => targetBot.sendPhoto(chatId, photo, options),
        sendGloballyLimited: task => task(),
        details: { getReportUrl: () => null },
        logger: { error: (...args) => logs.push(args), warn: (...args) => logs.push(args) }
    };
    return {
        sent,
        logs,
        bot,
        ...createAuditBotDelivery({ ...defaults, ...overrides, logger: overrides.logger || defaults.logger })
    };
}

const sampleAd = {
    title: 'Телефон <состояние>',
    description: 'Хорошее состояние & комплект',
    priceByn: 250,
    stateTxt: 'Минская область',
    townTxt: 'Минск',
    categoryTxt: 'Телефоны',
    link: 'https://www.kufar.by/item/123',
    sellerId: 'seller-1',
    isPhone: false,
    aiMark: '❌',
    aiReason: 'Не соответствует запросу'
};

test('audit delivery formats escaped ad text and sends a photo with caption', async () => {
    const delivery = makeDelivery();
    const result = await delivery.sendAuditAd(123, sampleAd);

    assert.equal(result.sent, true);
    assert.equal(result.mode, 'photo');
    assert.equal(delivery.sent.length, 1);
    assert.equal(delivery.sent[0].type, 'photo');
    assert.match(delivery.sent[0].options.caption, /Телефон &lt;состояние&gt;/);
    assert.match(delivery.sent[0].options.caption, /Хорошее состояние &amp; комплект/);
    assert.match(delivery.sent[0].options.caption, /Решение AI: ❌/);
});

test('audit delivery falls back to text if photo preparation rejects', async () => {
    const delivery = makeDelivery({
        getAdTelegramPhoto: async () => { throw new Error('image server offline'); }
    });
    const result = await delivery.sendAuditAd(123, sampleAd);

    assert.equal(result.mode, 'text');
    assert.equal(delivery.sent.length, 1);
    assert.equal(delivery.sent[0].type, 'text');
    assert.match(delivery.sent[0].text, /Телефон/);
    assert.equal(delivery.logs.length, 1);
});

test('audit delivery falls back to text if Telegram rejects the photo', async () => {
    const delivery = makeDelivery({
        sendPhotoWithRetry: async () => { throw new Error('502 Bad Gateway'); }
    });
    const result = await delivery.sendAuditAd(123, sampleAd);

    assert.equal(result.mode, 'text');
    assert.equal(delivery.sent.length, 1);
    assert.equal(delivery.sent[0].type, 'text');
    assert.match(delivery.logs[0][1], /502/);
});

test('audit delivery awaits a prebuilt photo promise and does not recreate a collage', async () => {
    let photoBuilds = 0;
    const delivery = makeDelivery({
        getAdTelegramPhoto: async () => { photoBuilds++; return Buffer.from('photo'); }
    });
    const ad = { ...sampleAd, telegramPhotoPromise: Promise.resolve(Buffer.from('shared-photo')) };
    const result = await delivery.sendAuditAd(123, ad);

    assert.equal(result.mode, 'photo');
    assert.equal(photoBuilds, 0);
});

test('audit delivery propagates a text failure so the batch logs a real delivery failure', async () => {
    const delivery = makeDelivery({
        getAdTelegramPhoto: async () => null,
        sendGloballyLimited: async task => task(),
        // Replace bot access with an API that rejects text delivery.
        getBot: () => ({ sendMessage: async () => { throw new Error('403 bot was blocked'); } })
    });

    await assert.rejects(delivery.sendAuditAd(123, sampleAd), /403 bot was blocked/);
});
