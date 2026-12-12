'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildTelegramFileUrl, getTelegramFileLink } = require('../telegramFileUrl');

test('grammY getFile response is converted into the official Telegram download URL', async () => {
    const calls = [];
    const api = {
        async getFile(fileId) {
            calls.push(fileId);
            return { file_id: fileId, file_path: 'documents/2026/report file.txt' };
        }
    };

    const url = await getTelegramFileLink(api, '123:secret-token', 'file-id-1');
    assert.deepEqual(calls, ['file-id-1']);
    assert.equal(url, 'https://api.telegram.org/file/bot123:secret-token/documents/2026/report%20file.txt');
});

test('Telegram file URL builder validates token and getFile response', () => {
    assert.throws(() => buildTelegramFileUrl('', { file_path: 'a.txt' }), /token is not configured/i);
    assert.throws(() => buildTelegramFileUrl('123:token', {}), /file_path/i);
});

test('file helper fails clearly when the API client has no getFile method', async () => {
    await assert.rejects(getTelegramFileLink({}, '123:token', 'id'), /does not implement getFile/);
});
