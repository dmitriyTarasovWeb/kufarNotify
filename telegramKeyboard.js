'use strict';

const { getRuntimeNumber } = require('./runtimeConstants');

const FIGURE_SPACE = '\u2007';

/**
 * Telegram has no button width property. Padding button labels with figure
 * spaces gives clients a stable text width while keeping callback data intact.
 * Very long labels are shortened consistently instead of stretching a row.
 */
function getVisibleContentWidth(contentText) {
    if (typeof contentText !== 'string' || !contentText) return 0;
    const plainText = contentText
        .replace(/<[^>]*>/gu, '')
        .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/giu, 'x');
    return plainText.split(/\r?\n/u).reduce((widest, line) =>
        Math.max(widest, Array.from(line.trim()).length), 0);
}

function normalizeInlineKeyboardRows(rows, contentText = '') {
    if (!Array.isArray(rows)) return rows;

    const minWidth = Math.max(1, getRuntimeNumber('telegramButtonMinLabelChars'));
    const maxWidth = Math.max(minWidth, getRuntimeNumber('telegramButtonMaxLabelChars'));
    const bodyWidth = getVisibleContentWidth(contentText);
    const bodyOffset = Math.max(0, getRuntimeNumber('telegramButtonTextWidthOffsetChars'));
    const normalized = rows.map(row => Array.isArray(row) ? row.map(button => {
        if (!button || typeof button.text !== 'string') return button;
        // Remove only our own previous padding before recalculating it.
        // Padding both sides preserves Telegram's native centered label layout.
        const rawText = button.text.replace(/^\u2007+|\u2007+$/gu, '');
        const characters = Array.from(rawText);
        const clipped = characters.length > maxWidth
            ? `${characters.slice(0, Math.max(1, maxWidth - 1)).join('')}…`
            : rawText;
        return { ...button, text: clipped };
    }) : row);

    return normalized.map(row => {
        if (!Array.isArray(row)) return row;
        const widestInRow = row.reduce((widest, button) => {
            if (!button || typeof button.text !== 'string') return widest;
            return Math.max(widest, Array.from(button.text).length);
        }, minWidth);
        // One-button rows align close to the message text width. Multi-button
        // rows keep equal columns without becoming excessively wide.
        const preferredWidth = row.length === 1 && bodyWidth > 0
            ? Math.max(minWidth, bodyWidth - bodyOffset)
            : widestInRow;
        const targetWidth = Math.min(maxWidth, Math.max(minWidth, preferredWidth));
        return row.map(button => {
            if (!button || typeof button.text !== 'string') return button;
            const currentWidth = Array.from(button.text).length;
            if (currentWidth >= targetWidth) return button;
            const missingWidth = targetWidth - currentWidth;
            const leftPadding = Math.floor(missingWidth / 2);
            const rightPadding = missingWidth - leftPadding;
            return {
                ...button,
                text: `${FIGURE_SPACE.repeat(leftPadding)}${button.text}${FIGURE_SPACE.repeat(rightPadding)}`
            };
        });
    });
}

function normalizeTelegramOptions(options = {}, contentText = '') {
    if (!options || typeof options !== 'object') return options;
    const markup = options.reply_markup;
    if (!markup || !Array.isArray(markup.inline_keyboard)) return options;
    return {
        ...options,
        reply_markup: {
            ...markup,
            inline_keyboard: normalizeInlineKeyboardRows(markup.inline_keyboard, contentText)
        }
    };
}

module.exports = { normalizeInlineKeyboardRows, normalizeTelegramOptions };
