'use strict';

const { getRuntimeNumber } = require('./runtimeConstants');

const parseTelegramStatus = error => {
    const direct = Number(error && (error.error_code || error.statusCode || error.status));
    if (Number.isFinite(direct) && direct > 0) return direct;
    const match = String(error && error.message || '').match(/\b(\d{3}):/);
    return match ? Number(match[1]) : 0;
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function sendPhotoWithRetry(bot, chatId, photo, options = {}) {
    const retries = Math.max(0, getRuntimeNumber('telegramPhotoRetryCount'));
    const baseDelay = Math.max(0, getRuntimeNumber('telegramPhotoRetryDelayMs'));

    for (let attempt = 0; ; attempt++) {
        try {
            return await bot.sendPhoto(chatId, photo, options);
        } catch (error) {
            const status = parseTelegramStatus(error);
            const retryable = status === 429 || status >= 500 || status === 0;
            if (!retryable || attempt >= retries) throw error;

            const retryAfterSeconds = Number(error && error.parameters && error.parameters.retry_after);
            const waitMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? retryAfterSeconds * 1000
                : baseDelay * (attempt + 1);
            console.warn(`[Telegram] Повторная отправка фото после ошибки${status ? ` ${status}` : ''}; попытка ${attempt + 1}/${retries}.`);
            await sleep(waitMs);
        }
    }
}

module.exports = { sendPhotoWithRetry, parseTelegramStatus };
