'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createChatSerialMiddleware } = require('../chatSerialQueue');

function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
}

test('updates from one chat run in arrival order while different chats run concurrently', async () => {
    const middleware = createChatSerialMiddleware();
    const firstStarted = deferred();
    const releaseFirst = deferred();
    const secondStarted = deferred();
    const otherChatStarted = deferred();
    const order = [];

    const invoke = (chatId, next) => middleware({ chat: { id: chatId } }, next);
    const first = invoke(100, async () => {
        order.push('first-start');
        firstStarted.resolve();
        await releaseFirst.promise;
        order.push('first-end');
    });
    await firstStarted.promise;

    const second = invoke(100, async () => {
        order.push('second-start');
        secondStarted.resolve();
    });
    const other = invoke(200, async () => {
        order.push('other-start');
        otherChatStarted.resolve();
    });

    await otherChatStarted.promise;
    assert.equal(order.includes('second-start'), false, 'same-chat update must wait');
    assert.equal(order.includes('other-start'), true, 'another chat must not wait');

    releaseFirst.resolve();
    await Promise.all([first, second, other]);
    await secondStarted.promise;
    assert.deepEqual(order, ['first-start', 'other-start', 'first-end', 'second-start']);
});

test('a rejected update releases its chat queue for subsequent messages', async () => {
    const middleware = createChatSerialMiddleware();
    await assert.rejects(
        middleware({ chat: { id: 7 } }, async () => { throw new Error('test failure'); }),
        /test failure/
    );
    let called = false;
    await middleware({ chat: { id: 7 } }, async () => { called = true; });
    assert.equal(called, true);
});
