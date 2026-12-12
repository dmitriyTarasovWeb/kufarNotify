'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('AI prompt and token management actions share one inline row', () => {
    assert.match(appSource, /\[\s*\{ text: '✍️ Изменить промпт',[\s\S]*?\},\s*\{ text: '🗂 Управление токенами'/);
});

test('audit and AI help actions share one inline row', () => {
    assert.match(appSource, /\[\s*\{ text: '🤖 Бот-аудит',[\s\S]*?\},\s*\{ text: 'ℹ️ О настройках AI'/);
});

test('prompt TXT upload starts a fresh AI menu message', () => {
    assert.match(appSource, /promptUploadedAsFile \? null : promptSuccessMessageId,[\s\S]*?promptUploadedAsFile/);
    assert.match(appSource, /let messageId = forceNewMessage[\s\S]*?\? null/);
});
