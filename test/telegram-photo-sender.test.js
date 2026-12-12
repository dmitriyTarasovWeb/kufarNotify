'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setRuntimeConstantsProvider } = require('../runtimeConstants');
const { sendPhotoWithRetry, parseTelegramStatus } = require('../telegramPhotoSender');

setRuntimeConstantsProvider(() => ({ telegramPhotoRetryCount: 2, telegramPhotoRetryDelayMs: 1 }));

test('photo sender retries temporary Telegram 502 errors', async () => {
    let attempts = 0;
    const bot = {
        async sendPhoto() {
            attempts++;
            if (attempts === 1) throw new Error("Call to 'sendPhoto' failed! (502: Bad Gateway)");
            return { message_id: 10 };
        }
    };
    const result = await sendPhotoWithRetry(bot, 101, Buffer.from('photo'), { caption: 'test' });
    assert.equal(result.message_id, 10);
    assert.equal(attempts, 2);
});

test('photo sender does not retry permanent 413 payload errors', async () => {
    let attempts = 0;
    const bot = { async sendPhoto() { attempts++; throw new Error("Call to 'sendPhoto' failed! (413: Request Entity Too Large)"); } };
    await assert.rejects(sendPhotoWithRetry(bot, 101, Buffer.from('photo')), /413/);
    assert.equal(attempts, 1);
});

test('Telegram error status is parsed from grammY error messages', () => {
    assert.equal(parseTelegramStatus(new Error('sendPhoto failed (502: Bad Gateway)')), 502);
    assert.equal(parseTelegramStatus({ error_code: 429 }), 429);
});
