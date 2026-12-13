'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createGlobalSendLimiter } = require('../auditBotRateLimiter');

test('audit global limiter uses an explicit millisecond conversion and serializes sends', async () => {
    let now = 10000;
    const waits = [];
    const limiter = createGlobalSendLimiter({
        getGapSeconds: () => 1,
        delay: async ms => { waits.push(ms); now += ms; },
        now: () => now,
        millisecondsPerSecond: 1000
    });
    const results = [];

    await Promise.all([
        limiter.run(async () => { results.push('first'); return 1; }),
        limiter.run(async () => { results.push('second'); return 2; }),
        limiter.run(async () => { results.push('third'); return 3; })
    ]);

    assert.deepEqual(results, ['first', 'second', 'third']);
    assert.deepEqual(waits, [1000, 1000]);
});

test('audit global limiter queue continues after a failed Telegram operation', async () => {
    let now = 10000;
    const limiter = createGlobalSendLimiter({
        getGapSeconds: () => 0,
        delay: async ms => { now += ms; },
        now: () => now,
        millisecondsPerSecond: 1000
    });

    await assert.rejects(limiter.run(async () => { throw new Error('Telegram 502'); }), /502/);
    const result = await limiter.run(async () => 'sent');
    assert.equal(result, 'sent');
});
