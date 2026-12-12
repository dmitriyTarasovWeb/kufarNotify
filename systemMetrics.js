'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { getRuntimeNumber } = require('./runtimeConstants');
const { TIME_UNITS } = require('./constants');

let metricsPath = '';
let timer = null;
let writeQueue = Promise.resolve();
const networkErrorWindowMs = () => getRuntimeNumber('networkErrorWindowMinutes') * TIME_UNITS.MILLISECONDS_PER_SECOND * TIME_UNITS.SECONDS_PER_MINUTE;
const recentNetworkErrors = [];
const networkErrorLogIntervalMs = () => getRuntimeNumber('networkErrorLogIntervalMinutes') * TIME_UNITS.MILLISECONDS_PER_SECOND * TIME_UNITS.SECONDS_PER_MINUTE;
const metricsIntervalMs = () => getRuntimeNumber('systemMetricsIntervalMinutes') * TIME_UNITS.MILLISECONDS_PER_SECOND * TIME_UNITS.SECONDS_PER_MINUTE;
const metricsRetentionMs = () => getRuntimeNumber('systemMetricsRetentionDays') * TIME_UNITS.HOURS_PER_DAY * TIME_UNITS.MINUTES_PER_HOUR * TIME_UNITS.MILLISECONDS_PER_SECOND * TIME_UNITS.SECONDS_PER_MINUTE;
let lastPersistedNetworkErrorAt = 0;
let suppressedNetworkErrors = 0;

function initialize(dataDirectory) {
    metricsPath = path.join(dataDirectory, 'system-metrics.jsonl');
    fs.mkdirSync(path.dirname(metricsPath), { recursive: true });
    record('startup', { node: process.version, platform: process.platform, arch: process.arch });
    refreshRuntimeSettings();
}

function refreshRuntimeSettings() {
    if (timer) clearInterval(timer);
    timer = setInterval(() => record('sample'), metricsIntervalMs());
    if (typeof timer.unref === 'function') timer.unref();
}

function record(type, details = {}) {
    if (!metricsPath) return;
    const item = {
        timestamp: new Date().toISOString(),
        type,
        memory: process.memoryUsage(),
        load: os.loadavg(),
        freeMemory: os.freemem(),
        totalMemory: os.totalmem(),
        uptime: os.uptime(),
        processUptime: process.uptime(),
        networkErrorsLastHour: countRecentNetworkErrors(),
        details
    };
    const line = `${JSON.stringify(item)}\n`;
    writeQueue = writeQueue.then(() => fs.promises.appendFile(metricsPath, line, 'utf8')).catch(error => {
        console.error('[metrics] Failed to persist system sample:', error.message);
    });
    return item;
}

function recordNetworkError(details = {}) {
    const now = Date.now();
    recentNetworkErrors.push(now);
    pruneNetworkErrors(now);
    suppressedNetworkErrors++;
    if (now - lastPersistedNetworkErrorAt < networkErrorLogIntervalMs()) return;
    const occurrences = suppressedNetworkErrors;
    suppressedNetworkErrors = 0;
    lastPersistedNetworkErrorAt = now;
    record('network-error', { ...details, occurrences });
}

function pruneNetworkErrors(now = Date.now()) {
    while (recentNetworkErrors.length && recentNetworkErrors[0] < now - networkErrorWindowMs()) recentNetworkErrors.shift();
}

function countRecentNetworkErrors() {
    pruneNetworkErrors();
    return recentNetworkErrors.length;
}

async function getWeeklyReport() {
    const now = Date.now();
    const cutoff = now - metricsRetentionMs();
    const samples = [];
    if (metricsPath && fs.existsSync(metricsPath)) {
        const stream = fs.createReadStream(metricsPath, { encoding: 'utf8' });
        let pending = '';
        for await (const chunk of stream) {
            pending += chunk;
            const lines = pending.split('\n');
            pending = lines.pop() || '';
            for (const line of lines) {
                try {
                    const item = JSON.parse(line);
                    const timestamp = Date.parse(item.timestamp);
                    if (Number.isFinite(timestamp) && timestamp >= cutoff) samples.push(item);
                } catch (_) { /* A truncated journal line is ignored. */ }
            }
        }
        if (pending.trim()) {
            try {
                const item = JSON.parse(pending);
                if (Date.parse(item.timestamp) >= cutoff) samples.push(item);
            } catch (_) { /* ignore */ }
        }
    }

    const byHour = new Map();
    for (const sample of samples) {
        const hour = new Date(sample.timestamp);
        hour.setMinutes(0, 0, 0);
        const key = hour.toISOString();
        if (!byHour.has(key)) byHour.set(key, { timestamp: key, samples: 0, rss: 0, heapUsed: 0, freeMemory: 0, load1: 0, networkErrors: 0, networkFailures: 0 });
        const agg = byHour.get(key);
        agg.samples++;
        agg.rss += Number(sample.memory && sample.memory.rss || 0);
        agg.heapUsed += Number(sample.memory && sample.memory.heapUsed || 0);
        agg.freeMemory += Number(sample.freeMemory || 0);
        agg.load1 += Number(Array.isArray(sample.load) ? sample.load[0] : 0);
        if (sample.type === 'network-error') agg.networkFailures++;
        agg.networkErrors = Math.max(agg.networkErrors, Number(sample.networkErrorsLastHour || 0));
    }
    return [...byHour.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map(item => ({
        ...item,
        rss: item.samples ? Math.round(item.rss / item.samples) : 0,
        heapUsed: item.samples ? Math.round(item.heapUsed / item.samples) : 0,
        freeMemory: item.samples ? Math.round(item.freeMemory / item.samples) : 0,
        load1: item.samples ? Number((item.load1 / item.samples).toFixed(2)) : 0
    }));
}

function getCurrentSnapshot() {
    const memory = process.memoryUsage();
    const cpus = os.cpus();
    return {
        timestamp: new Date().toISOString(),
        node: process.version,
        platform: `${os.type()} ${os.release()} (${os.arch()})`,
        hostname: os.hostname(),
        uptimeSeconds: os.uptime(),
        processUptimeSeconds: process.uptime(),
        pid: process.pid,
        cpuCount: cpus.length,
        loadAverage: os.loadavg(),
        memory: {
            rss: memory.rss,
            heapTotal: memory.heapTotal,
            heapUsed: memory.heapUsed,
            external: memory.external,
            arrayBuffers: memory.arrayBuffers,
            systemTotal: os.totalmem(),
            systemFree: os.freemem()
        },
        recentNetworkErrors: countRecentNetworkErrors()
    };
}

module.exports = { initialize, refreshRuntimeSettings, record, recordNetworkError, getWeeklyReport, getCurrentSnapshot };
