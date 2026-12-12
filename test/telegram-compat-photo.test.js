'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

class FakeInputFile {
    constructor(data, fileName) {
        this.data = data;
        this.fileName = fileName;
    }
}

class FakeBot {
    constructor() {
        this.api = {
            async sendPhoto(chatId, photo, options) { return { chatId, photo, options }; },
            async sendMessage(chatId, text, options) { return { chatId, text, options }; },
            async editMessageText() { return true; },
            async editMessageReplyMarkup() { return true; }
        };
    }
    use() {}
    catch() {}
}

test('Telegram compatibility layer uploads photo buffers as grammY InputFile instances', async () => {
    const originalLoad = Module._load;
    Module._load = function (request, parent, isMain) {
        if (request === 'grammy') return { Bot: FakeBot, InputFile: FakeInputFile };
        return originalLoad.call(this, request, parent, isMain);
    };

    try {
        const compatPath = require.resolve('../telegramCompat');
        delete require.cache[compatPath];
        const TelegramBotCompat = require('../telegramCompat');
        const bot = new TelegramBotCompat('test-token', { polling: { autoStart: false } });
        const sourceBuffer = Buffer.from('local-photo');
        const result = await bot.sendPhoto(101, sourceBuffer, { caption: 'test caption' });

        assert.ok(result.photo instanceof FakeInputFile);
        assert.deepEqual(result.photo.data, sourceBuffer);
        assert.equal(result.photo.fileName, 'kufar-ad.jpg');
        assert.equal(result.options.caption, 'test caption');
    } finally {
        Module._load = originalLoad;
    }
});
