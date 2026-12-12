'use strict';

/**
 * Serializes updates belonging to one Telegram chat while allowing different
 * chats to run concurrently. This protects conversational state from races
 * when the grammY runner processes updates in parallel.
 */
function createChatSerialMiddleware(getKey = defaultChatKey) {
    const queues = new Map();

    return async function chatSerialMiddleware(ctx, next) {
        const rawKey = getKey(ctx);
        if (rawKey === undefined || rawKey === null || rawKey === '') return next();

        const key = String(rawKey);
        const predecessor = queues.get(key) || Promise.resolve();
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        const tail = predecessor.catch(() => {}).then(() => gate);
        queues.set(key, tail);

        await predecessor.catch(() => {});
        try {
            await next();
        } finally {
            release();
            if (queues.get(key) === tail) queues.delete(key);
        }
    };
}

function defaultChatKey(ctx) {
    return ctx?.chat?.id
        ?? ctx?.callbackQuery?.message?.chat?.id
        ?? ctx?.message?.chat?.id
        ?? ctx?.editedMessage?.chat?.id
        ?? ctx?.from?.id;
}

module.exports = { createChatSerialMiddleware, defaultChatKey };
