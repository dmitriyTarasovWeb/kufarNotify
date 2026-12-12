'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createUpdatePauseGate } = require('../updatePauseGate');

function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
}

test('pause waits for active updates and holds new updates until resumed', async () => {
    const gate = createUpdatePauseGate();
    const activeRelease = deferred();
    let activeCompleted = false;
    const activeUpdate = gate.middleware({}, async () => {
        await activeRelease.promise;
        activeCompleted = true;
    });

    const pauseComplete = gate.pause();
    assert.deepEqual(gate.getState(), { paused: true, activeUpdates: 1 });
    let newUpdateStarted = false;
    const waitingUpdate = gate.middleware({}, async () => { newUpdateStarted = true; });

    await Promise.resolve();
    assert.equal(newUpdateStarted, false);
    activeRelease.resolve();
    await activeUpdate;
    await pauseComplete;
    assert.equal(activeCompleted, true);
    assert.deepEqual(gate.getState(), { paused: true, activeUpdates: 0 });
    assert.equal(newUpdateStarted, false);

    gate.resume();
    await waitingUpdate;
    assert.equal(newUpdateStarted, true);
    assert.deepEqual(gate.getState(), { paused: false, activeUpdates: 0 });
});

test('pause is idempotent and can be reused after resume', async () => {
    const gate = createUpdatePauseGate();
    await Promise.all([gate.pause(), gate.pause()]);
    assert.equal(gate.getState().paused, true);
    gate.resume();
    await gate.middleware({}, async () => true);
    assert.equal(gate.getState().paused, false);
});
