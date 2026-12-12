'use strict';

/**
 * Stops new updates from entering application handlers and waits for active
 * updates to leave. Existing work is allowed to finish before a maintenance
 * snapshot or restore starts.
 */
function createUpdatePauseGate() {
    let paused = false;
    let pausePromise = null;
    let releasePausedUpdates = null;
    let activeUpdates = 0;
    const drainResolvers = [];

    async function middleware(_ctx, next) {
        while (paused && pausePromise) await pausePromise;
        activeUpdates++;
        try {
            return await next();
        } finally {
            activeUpdates--;
            if (paused && activeUpdates === 0) {
                for (const resolve of drainResolvers.splice(0)) resolve();
            }
        }
    }

    async function pause() {
        if (!paused) {
            paused = true;
            pausePromise = new Promise(resolve => { releasePausedUpdates = resolve; });
        }
        if (activeUpdates === 0) return;
        await new Promise(resolve => drainResolvers.push(resolve));
    }

    function resume() {
        if (!paused) return;
        paused = false;
        const release = releasePausedUpdates;
        releasePausedUpdates = null;
        pausePromise = null;
        if (release) release();
    }

    return {
        middleware,
        pause,
        resume,
        getState: () => ({ paused, activeUpdates })
    };
}

module.exports = { createUpdatePauseGate };
