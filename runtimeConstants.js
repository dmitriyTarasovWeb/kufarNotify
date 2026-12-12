'use strict';

const { RUNTIME_CONSTANT_DEFINITIONS } = require('./constants');

const DEFAULT_VALUES = Object.freeze(Object.fromEntries(
    Object.entries(RUNTIME_CONSTANT_DEFINITIONS).map(([key, definition]) => [key, definition.default])
));

let provider = () => ({});

function setRuntimeConstantsProvider(nextProvider) {
    provider = typeof nextProvider === 'function' ? nextProvider : () => ({});
}

function getRuntimeConstant(key, fallback = DEFAULT_VALUES[key]) {
    try {
        const value = provider()?.[key];
        if (value === undefined || value === null) return fallback;
        return value;
    } catch (_) {
        return fallback;
    }
}

function getRuntimeNumber(key, fallback = DEFAULT_VALUES[key]) {
    const value = Number(getRuntimeConstant(key, fallback));
    return Number.isFinite(value) ? value : fallback;
}

module.exports = { DEFAULT_VALUES, setRuntimeConstantsProvider, getRuntimeConstant, getRuntimeNumber };
