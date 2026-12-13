'use strict';

function createGlobalSendLimiter({ getGapSeconds, delay, now = Date.now, millisecondsPerSecond }) {
    if (typeof getGapSeconds !== 'function') throw new TypeError('getGapSeconds must be a function');
    if (typeof delay !== 'function') throw new TypeError('delay must be a function');
    if (!Number.isFinite(millisecondsPerSecond) || millisecondsPerSecond <= 0) {
        throw new TypeError('millisecondsPerSecond must be a positive number');
    }

    let queue = Promise.resolve();
    let lastSendAt = 0;

    const run = task => {
        if (typeof task !== 'function') return Promise.reject(new TypeError('task must be a function'));
        const next = queue.catch(() => {}).then(async () => {
            const gap = Math.max(0, Number(getGapSeconds()) || 0) * millisecondsPerSecond;
            const waitMs = Math.max(0, lastSendAt + gap - now());
            if (waitMs > 0) await delay(waitMs);

            try {
                return await task();
            } finally {
                lastSendAt = now();
            }
        });
        queue = next.catch(() => {});
        return next;
    };

    return {
        run,
        waitForIdle: () => queue
    };
}

module.exports = { createGlobalSendLimiter };
