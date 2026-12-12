'use strict';

/**
 * grammY exposes getFile(), not node-telegram-bot-api's getFileLink().
 * Telegram's Bot API file URL format is documented as:
 * https://api.telegram.org/file/bot<TOKEN>/<file_path>
 */
function buildTelegramFileUrl(token, file) {
    if (typeof token !== 'string' || !token.trim()) {
        throw new Error('Telegram bot token is not configured');
    }
    if (!file || typeof file.file_path !== 'string' || !file.file_path.trim()) {
        throw new Error('Telegram did not return a file_path for this file');
    }

    const encodedPath = file.file_path
        .split('/')
        .map(segment => encodeURIComponent(segment))
        .join('/');
    return `https://api.telegram.org/file/bot${token.trim()}/${encodedPath}`;
}

async function getTelegramFileLink(api, token, fileId) {
    if (!api || typeof api.getFile !== 'function') {
        throw new TypeError('Telegram API client does not implement getFile()');
    }
    if (typeof fileId !== 'string' || !fileId.trim()) {
        throw new TypeError('A valid Telegram file_id is required');
    }

    const file = await api.getFile(fileId);
    return buildTelegramFileUrl(token, file);
}

module.exports = { buildTelegramFileUrl, getTelegramFileLink };
