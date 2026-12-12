'use strict';

const { Bot, InputFile } = require('grammy');
const { normalizeTelegramOptions } = require('./telegramKeyboard.js');
const { PHOTO_PROCESSING_CONSTANTS } = require('./constants.js');
const { createChatSerialMiddleware } = require('./chatSerialQueue.js');
const { createUpdatePauseGate } = require('./updatePauseGate.js');
const { getTelegramFileLink } = require('./telegramFileUrl.js');

/**
 * A narrow compatibility facade used during the migration from
 * node-telegram-bot-api to grammY. Application code can migrate gradually,
 * while all Telegram transport is handled by the current grammY runtime.
 */
class TelegramBotCompat {
    constructor(token, options = {}) {
        if (!token || typeof token !== 'string') {
            throw new Error('Telegram bot token is not configured');
        }

        this.bot = new Bot(token);
        this.api = this.bot.api;
        this.token = token;
        this.started = false;
        this.startPromise = null;
        this.listeners = new Map();
        this.onceListeners = new Map();
        this.runnerHandle = null;
        this.maxConcurrency = boundedConcurrency(process.env.TELEGRAM_MAX_CONCURRENCY);
        this.pauseGate = createUpdatePauseGate();

        // Register before all application handlers so the lock covers the full
        // middleware stack, including callbacks and long-running file handling.
        this.bot.use(createChatSerialMiddleware());
        this.bot.use(this.pauseGate.middleware);

        this.bot.catch(error => {
            const err = error && error.error ? error.error : error;
            this.emit('polling_error', err);
            this.emit('error', err);
            console.error('[grammY] Unhandled bot error:', err && err.message ? err.message : err);
        });

        if (options.polling && options.polling.autoStart !== false) {
            // setImmediate ensures all synchronous handlers are registered first.
            setImmediate(() => this.start().catch(error => {
                console.error('[grammY] Polling start failed:', error.message);
            }));
        }
    }

    on(event, handler) {
        if (typeof handler !== 'function') throw new TypeError('Telegram handler must be a function');
        if (event === 'message') {
            this.bot.on('message', ctx => handler(ctx.message, ctx));
        } else if (event === 'callback_query') {
            this.bot.on('callback_query', ctx => handler(ctx.callbackQuery, ctx));
        } else if (event === 'edited_message') {
            this.bot.on('edited_message', ctx => handler(ctx.editedMessage, ctx));
        } else if (event === 'polling_error' || event === 'error') {
            const key = this.listeners.get(event) || [];
            key.push(handler);
            this.listeners.set(event, key);
        } else {
            throw new Error(`Unsupported Telegram event: ${event}`);
        }
        return this;
    }

    once(event, handler) {
        if (event !== 'message') {
            const wrapper = (...args) => {
                this.off(event, wrapper);
                return handler(...args);
            };
            return this.on(event, wrapper);
        }

        let fired = false;
        const wrapper = (message, ctx) => {
            if (fired) return;
            fired = true;
            this.off('message', wrapper);
            return handler(message, ctx);
        };
        this.onceListeners.set(handler, wrapper);
        return this.on('message', wrapper);
    }

    off(event, handler) {
        if (event === 'polling_error' || event === 'error') {
            this.listeners.set(event, (this.listeners.get(event) || []).filter(item => item !== handler));
        }
        // grammY middleware is intentionally not dynamically removed by this adapter.
        return this;
    }

    emit(event, value) {
        for (const listener of this.listeners.get(event) || []) {
            try { listener(value); } catch (error) {
                console.error(`[grammY] ${event} listener failed:`, error.message);
            }
        }
    }

    sendMessage(chatId, text, options = {}) {
        const { chat_id, ...telegramOptions } = normalizeTelegramOptions(options || {}, text);
        return this.api.sendMessage(chat_id || chatId, String(text ?? ''), telegramOptions);
    }

    sendPhoto(chatId, photo, options = {}) {
        const { chat_id, ...telegramOptions } = normalizeTelegramOptions(options || {}, options && options.caption);
        const upload = Buffer.isBuffer(photo) || photo instanceof Uint8Array
            ? new InputFile(Buffer.from(photo), PHOTO_PROCESSING_CONSTANTS.AD_PHOTO_FILENAME)
            : photo;
        return this.api.sendPhoto(chat_id || chatId, upload, telegramOptions);
    }

    sendDocument(chatId, document, options = {}) {
        const { chat_id, ...telegramOptions } = options || {};
        return this.api.sendDocument(chat_id || chatId, document, telegramOptions);
    }

    editMessageText(text, options = {}) {
        const chatId = options.chat_id;
        const messageId = options.message_id;
        if (!chatId || !messageId) throw new Error('editMessageText requires chat_id and message_id');
        const { chat_id, message_id, ...telegramOptions } = normalizeTelegramOptions(options, text);
        return this.api.editMessageText(chatId, messageId, String(text ?? ''), telegramOptions);
    }

    editMessageReplyMarkup(options = {}) {
        const { chat_id, message_id, ...telegramOptions } = normalizeTelegramOptions(options);
        return this.api.editMessageReplyMarkup(chat_id, message_id, telegramOptions);
    }

    deleteMessage(chatId, messageId) {
        return this.api.deleteMessage(chatId, messageId);
    }

    answerCallbackQuery(callbackQueryId, options = {}) {
        return this.api.answerCallbackQuery(callbackQueryId, options);
    }

    getMe() { return this.api.getMe(); }
    getFile(fileId) { return this.api.getFile(fileId); }
    getFileLink(fileId) { return getTelegramFileLink(this.api, this.token, fileId); }

    use(...middleware) {
        this.bot.use(...middleware);
        return this;
    }

    pauseUpdates() { return this.pauseGate.pause(); }

    resumeUpdates() { this.pauseGate.resume(); }

    start() {
        if (this.started) return this.startPromise || Promise.resolve();
        this.started = true;
        this.startPromise = (async () => {
            // The official runner applies bounded concurrent update processing.
            // Chat serialization above prevents per-user state races.
            const { run } = await import('@grammyjs/runner');
            this.runnerHandle = run(this.bot, {
                sink: { concurrency: this.maxConcurrency }
            });
            return this.runnerHandle;
        })().catch(error => {
            this.started = false;
            this.runnerHandle = null;
            this.emit('polling_error', error);
            throw error;
        });
        return this.startPromise;
    }

    async stop() {
        if (!this.started) return;
        this.started = false;
        const handle = this.runnerHandle;
        this.runnerHandle = null;
        if (handle) await handle.stop();
    }
}

function boundedConcurrency(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return 32;
    return Math.max(4, Math.min(64, Math.floor(parsed)));
}

module.exports = TelegramBotCompat;
