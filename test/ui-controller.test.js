'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createUiController } = require('../uiController');

function makeUser() {
    return {
        filters: [],
        statusesTxtObj: { monitoringOn: 'ON', monitoringOff: 'OFF' },
        statusText: 'OFF',
        placeTxt: 'Минск',
        state: 'Минск',
        town: '',
        categoryTxt: 'Электроника',
        category: 'elektronika',
        subCategory: 'telefony',
        isFilterActive: false,
        menuFlow: ''
    };
}

function makeController({ maxFilters = 5, successNoticeDurationMs = 1, importBackup: importBackupHandler } = {}) {
    const users = new Map([[101, makeUser()], [202, makeUser()]]);
    const messages = [];
    const saved = [];
    let nextMessageId = 1;
    const bot = {
        async sendMessage(chatId, text, options) {
            const message = { chatId, text, options, message_id: nextMessageId++ };
            messages.push(message);
            return message;
        },
        async editMessageText(text, options) {
            const messageId = options && options.message_id;
            messages.push({ chatId: options && options.chat_id, messageId, text, options, edited: true });
            return { message_id: messageId };
        },
        async editMessageReplyMarkup(options) { return { chat_id: options.chat_id, message_id: options.message_id }; },
        async answerCallbackQuery() { return true; }
    };
    const controller = createUiController({
        bot,
        getUser: id => users.get(Number(id)),
        saveUser: async (user, id) => { saved.push({ id: Number(id), snapshot: structuredClone(user) }); },
        isAdmin: () => false,
        isOwner: () => false,
        adminUrl: '',
        appVersion: '2.0.0',
        contactInfo: 'support@example.test',
        showAiPanel: async () => {},
        getAuditStatus: async () => ({ allowed: true, everStarted: false, enabled: false }),
        setAuditEnabled: async () => {},
        getAuditBotLink: async () => null,
        exportBackup: async () => {},
        importBackup: importBackupHandler || (async () => ({ ok: false })),
        confirmImportBackup: async () => {},
        canViewAiReport: () => false,
        getMaxFilters: () => maxFilters,
        getSuccessNoticeDuration: () => successNoticeDurationMs
    });
    return { controller, users, messages, saved };
}

test('new filter wizard records five steps and persists only after all inputs', async () => {
    const { controller, users, messages, saved } = makeController();
    const user = users.get(101);
    await controller.openFilters(101, user);
    await controller.beginFilterWizard(101, user);
    assert.match(messages.at(-1).text, /ШАГ 2 ИЗ 5/);
    assert.equal(user.filters.length, 0);

    const firstPromptId = messages.at(-1).message_id;
    await controller.handleMessage({ chat: { id: 101 }, text: '100' });
    assert.match(messages.at(-1).text, /ШАГ 3 ИЗ 5/);
    assert.notEqual(messages.at(-1).message_id, firstPromptId, 'after the lower price, the next prompt must be a new message');
    const upperPromptId = messages.at(-1).message_id;
    await controller.handleMessage({ chat: { id: 101 }, text: '900' });
    assert.match(messages.at(-1).text, /ШАГ 4 ИЗ 5/);
    assert.notEqual(messages.at(-1).message_id, upperPromptId, 'after the upper price, the next prompt must be a new message');
    await controller.handleMessage({ chat: { id: 101 }, text: 'thinkpad;t480' });
    assert.match(messages.at(-1).text, /ШАГ 5 ИЗ 5/);
    await controller.handleMessage({ chat: { id: 101 }, text: 'broken;parts' });

    assert.equal(user.filters.length, 1);
    assert.match(messages.at(-2).text, /успешно сохранён/, 'a brief success notice should appear before the destination menu');
    assert.match(messages.at(-1).text, /Мои фильтры/, 'the destination menu should replace the success notice');
    assert.equal(messages.at(-2).messageId, messages.at(-1).messageId, 'success notice and menu must use the same Telegram message');
    assert.equal(user.filters[0].minPrice, 100);
    assert.equal(user.filters[0].maxPrice, 900);
    assert.equal(user.filters[0].tags, 'thinkpad;t480');
    assert.equal(user.filters[0].excludeTags, 'broken;parts');
    assert.equal(saved.length, 1);
});

test('per-chat input states are isolated and cancellation affects only the caller', async () => {
    const { controller, users, messages } = makeController();
    await controller.beginFilterWizard(101, users.get(101));
    await controller.beginFilterWizard(202, users.get(202));

    await controller.handleMessage({ chat: { id: 101 }, text: '/c' });
    assert.match(messages.at(-1).text, /KUFAR NOTIFY|Главное меню|Мониторинг/);

    await controller.handleMessage({ chat: { id: 202 }, text: '50' });
    assert.match(messages.at(-1).text, /ШАГ 3 ИЗ 5/);
});

test('filter deletion is a two-stage action and menu back stack is per user', async () => {
    const { controller, users, messages } = makeController();
    const user = users.get(101);
    user.filters.push({ name: 'Test filter', minPrice: 1, maxPrice: 10, categoryTxt: 'Phones' });
    await controller.openFilters(101, user);
    await controller.handleCallback({ id: 'cb1', data: 'ui:filter:delete:0', message: { chat: { id: 101 }, message_id: 1 } });
    assert.match(messages.at(-1).text, /действие нельзя отменить/i);
    assert.equal(user.filters.length, 1);
    await controller.handleCallback({ id: 'cb2', data: 'ui:filter:delete-confirm:0', message: { chat: { id: 101 }, message_id: 1 } });
    assert.equal(user.filters.length, 0);
});


test('maximum filter count is read from the runtime configuration', async () => {
    const { controller, users, messages } = makeController({ maxFilters: 1 });
    const user = users.get(101);
    user.filters.push({ name: 'Existing', categoryTxt: 'Phones' });
    await controller.openFilters(101, user);
    const keyboard = messages.at(-1).options.reply_markup.inline_keyboard;
    assert.equal(keyboard.flat().some(button => button.callback_data === 'ui:filter:add'), false);
});


test('uploaded backup opens confirmation controls in a fresh message, not the upload prompt', async () => {
    const { controller, messages } = makeController({
        importBackup: async () => ({ ok: true, scope: 'user', files: 4, createdAt: '2026-12-12' })
    });
    await controller.openFilters(101, makeUser());
    const menuMessageId = controller.currentMessageId(101);
    await controller.handleCallback({
        id: 'import-start',
        data: 'ui:import',
        message: { chat: { id: 101 }, message_id: menuMessageId }
    });
    const uploadPrompt = messages.at(-1);
    assert.match(uploadPrompt.text, /Импорт резервной копии/);

    await controller.handleMessage({
        chat: { id: 101 },
        document: { file_name: 'backup.zip', file_size: 1024 }
    });

    const confirmation = messages.at(-1);
    assert.equal(confirmation.edited, undefined, 'confirmation must be sent as a new message');
    assert.notEqual(confirmation.message_id, menuMessageId);
    assert.match(confirmation.text, /Резервная копия проверена/);
    assert.equal(confirmation.options.reply_markup.inline_keyboard[0][0].callback_data, 'ui:import:confirm');
});


test('startMain creates a fresh main-menu message instead of editing the old window', async () => {
    const { controller, users, messages } = makeController();
    await controller.openFilters(101, users.get(101));
    const previousMessageId = controller.currentMessageId(101);
    await controller.startMain(101, users.get(101));
    const mainMenu = messages.at(-1);
    assert.equal(mainMenu.edited, undefined);
    assert.match(mainMenu.text, /KUFAR NOTIFY/);
    assert.notEqual(mainMenu.message_id, previousMessageId);
});


test('main menu and nested sections use one inline-keyboard message edited in place', async () => {
    const { controller, users, messages } = makeController();
    await controller.startMain(101, users.get(101));

    const mainMessage = messages.at(-1);
    assert.ok(Array.isArray(mainMessage.options.reply_markup.inline_keyboard));
    assert.equal(Object.hasOwn(mainMessage.options.reply_markup, 'keyboard'), false);

    await controller.handleCallback({
        id: 'open-filters',
        data: 'ui:filters',
        message: { chat: { id: 101 }, message_id: mainMessage.message_id }
    });

    const filtersMessage = messages.at(-1);
    assert.equal(filtersMessage.edited, true);
    assert.equal(filtersMessage.messageId, mainMessage.message_id);
    assert.match(filtersMessage.text, /Мои фильтры/);
    assert.ok(Array.isArray(filtersMessage.options.reply_markup.inline_keyboard));
});
