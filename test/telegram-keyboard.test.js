'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeInlineKeyboardRows, normalizeTelegramOptions } = require('../telegramKeyboard');

const visualLength = value => Array.from(String(value).replace(/^\u2007+|\u2007+$/gu, '')).length;

test('inline keyboard labels are normalized to a consistent width without changing actions', () => {
    const rows = [
        [{ text: 'Изменить промпт', callback_data: 'ai_prompt' }, { text: 'Управление токенами', callback_data: 'ai_tokens' }],
        [{ text: 'Бот-аудит', callback_data: 'ui:audit' }, { text: 'О настройках AI', callback_data: 'ai_description' }]
    ];
    const normalized = normalizeInlineKeyboardRows(rows, '<b>Настройки AI-фильтра</b>\nТекст состояния AI и его дополнительные параметры включены.');
    const widths = normalized.flat().map(button => Array.from(button.text).length);
    assert.equal(new Set(widths).size, 1);
    assert.deepEqual(normalized.map(row => row.map(button => button.callback_data)), rows.map(row => row.map(button => button.callback_data)));
});

test('very long labels are kept within the configured cap and telegram options are copied', () => {
    const original = { reply_markup: { inline_keyboard: [[{ text: 'Очень длинное название кнопки, которое должно иметь разумную ширину', callback_data: 'x' }]] } };
    const normalized = normalizeTelegramOptions(original, 'Текст меню, который определяет ширину контейнера Telegram.');
    assert.notEqual(normalized, original);
    assert.equal(normalized.reply_markup.inline_keyboard[0][0].callback_data, 'x');
    assert.ok(visualLength(normalized.reply_markup.inline_keyboard[0][0].text) <= 30);
    assert.ok(visualLength(original.reply_markup.inline_keyboard[0][0].text) > 30);
});


test('single-column buttons align near the message text width while paired buttons stay equal', () => {
    const rows = [
        [{ text: 'Действие', callback_data: 'one' }],
        [{ text: 'Да', callback_data: 'yes' }, { text: 'Нет', callback_data: 'no' }]
    ];
    const normalized = normalizeInlineKeyboardRows(rows, 'Строка меню с описанием состояния системы и доступных действий пользователя.');
    const oneWidth = Array.from(normalized[0][0].text).length;
    const pairWidths = normalized[1].map(button => Array.from(button.text).length);
    assert.equal(pairWidths[0], pairWidths[1]);
    assert.ok(oneWidth > pairWidths[0], 'a single action button should align closer to the text bubble width');
});


test('inline button captions keep visual text centered when labels are padded', () => {
    const source = [[
        { text: 'Изменить', callback_data: 'edit' },
        { text: 'Управление токенами', callback_data: 'tokens' }
    ]];
    const result = normalizeInlineKeyboardRows(source, 'Настройки AI-фильтра');
    const [shortLabel, longLabel] = result[0];
    const leftPadding = (shortLabel.text.match(/^\u2007*/u) || [''])[0].length;
    const rightPadding = (shortLabel.text.match(/\u2007*$/u) || [''])[0].length;
    assert.ok(Math.abs(leftPadding - rightPadding) <= 1, 'left and right padding should be balanced');
    assert.equal(shortLabel.callback_data, 'edit');
    assert.equal(longLabel.callback_data, 'tokens');
});
