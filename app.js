require('dotenv').config();

const secondBotAudit = require('./secondBot.js');
const { sendPhotoWithRetry } = require('./telegramPhotoSender.js');
const details = require('./details.js');
const http = require('http');

const {
    API_PAGES_1_4,
    API_PAGE_TEMPLATE,
    NOT_EXIST,
    DIRECTORY_PATH,
    DEFAULT_HTTP_PORT,
    KUFAR_MONITORING_LOOP_INTERVAL_MS,
    KUFAR_CATEGORY_GROUP_DIVISOR,
    KUFAR_PRICE_MINOR_UNITS_PER_MAJOR,
    REPORT_SECURITY_CONSTANTS,
    HTTP_STATUS,
    TIME_UNITS,
    FILE_SIZE_UNITS,
    COMMANDS_STR,
    COMMANDS_ARR,
    EMOJIES,
    OPTIONS_FOR_DATE,
    LIMIT_ALARMS_IN_MINUTE,
    LIMIT_MINUTES_FIRST_BAN,
    STEP_FOR_BANS,
    CHECK_BAN_TIMEOUT,
    ADMINS_FILE,
    OWNER_ID,
    ADDITIONAL_PAGES_FOR_LOAD,
    CONCURRENCY,
    REGUEST_INTERVAL_START,
    REGUEST_INTERVAL_END,
    EMPTY_IMAGE_URL,
    IMAGE_ENDPOINT
} = require('./constants.js');

const PORT = Number(process.env.PORT || DEFAULT_HTTP_PORT);
const { getRuntimeNumber: getDefaultRuntimeNumber, getRuntimeConstant: getDefaultRuntimeConstant } = require('./runtimeConstants.js');

const {
    categoriesOpts,
    categoriesButtons,
    subCategoryBtn_1000,
    subCategoryBtn_2000,
    subCategoryBtn_3000,
    subCategoryBtn_4000,
    subCategoryBtn_5000,
    subCategoryBtn_6000,
    subCategoryBtn_7000,
    subCategoryBtn_8000,
    subCategoryBtn_9000,
    subCategoryBtn_10000,
    subCategoryBtn_11000,
    subCategoryBtn_12000,
    subCategoryBtn_13000,
    subCategoryBtn_14000,
    subCategoryBtn_15000,
    subCategoryBtn_16000,
    subCategoryBtn_17000,
    subCategoryBtn_18000,
    subCategoryBtn_19000,
    subCategoryBtn_20000,
    subCategoryBtn_21000,

    statesOpts,
    statesButtons,
    subTownBtn_Minsk,
    subTownBtn_Brestskaya,
    subTownBtn_Gomelskaya,
    subTownBtn_Grodnenskaya,
    subTownBtn_Mogilevskaya,
    subTownBtn_Minskaya,
    subTownBtn_Vitebskaya
} = require('./telegramBtn.js');

const {
    categoriesSwitch,
    subCategories_01_Switch,
    subCategories_02_Switch,
    subCategories_03_Switch,
    subCategories_04_Switch,
    subCategories_05_Switch,
    subCategories_06_Switch,
    subCategories_07_Switch,
    subCategories_08_Switch,
    subCategories_09_Switch,
    subCategories_10_Switch,
    subCategories_11_Switch,
    subCategories_12_Switch,
    subCategories_13_Switch,
    subCategories_14_Switch,
    subCategories_15_Switch,
    subCategories_16_Switch,
    subCategories_17_Switch,
    subCategories_18_Switch,
    subCategories_19_Switch,
    subCategories_20_Switch,
    subCategories_21_Switch,

    statesSwitch,
    subStatesMinskSwitch,
    subStatesBrestskayaSwitch,
    subStatesGomelskayaSwitch,
    subStatesGrodnenskayaSwitch,
    subStatesMogilevskayaSwitch,
    subStatesMinskayaSwitch,
    subStatesVitebskayaSwitch
} = require('./telegramBtnCases.js');

const {
    millisecOfTwoDates,
    delay,
    findObjectsNotInArray,
    mergeArrays,
    timeStr,
    changeKeyboard,
    fetchData,
    getSecondPagesData,
    executionTime,
    findNotExist,
    randomNumber
} = require('./helpers.js');

const {
    personalOptions
} = require('./mainClass.js');

const changeStateData = (stateId, townId, placeTxt, objectLink, chatId, messageId) => {
    objectLink.state = stateId;
    objectLink.town = townId;
    objectLink.placeTxt = placeTxt;

    if (Number.isInteger(objectLink.uiEditFilterIndex) && uiController) {
        uiController.handleLegacySelectionComplete(chatId, objectLink, messageId, {
            state: stateId, town: townId, placeTxt
        });
        return;
    }

    if (objectLink.isFilterActive === false) addFilter(objectLink, chatId, messageId);
};

const changeCategoryData = (categoryId, subcategoryId, categoryTxt, objectLink, chatId, botInstance, messageId) => {
    objectLink.category = categoryId;
    objectLink.subCategory = subcategoryId;
    objectLink.categoryTxt = categoryTxt;

    let keyboard = statesOpts.reply_markup.inline_keyboard;
    if (Number.isInteger(objectLink.uiEditFilterIndex)) {
        keyboard = [...keyboard, [{ text: 'Отмена', callback_data: 'ui:cancel-category' }]];
    }
    const title = Number.isInteger(objectLink.uiEditFilterIndex)
        ? '<b>ШАГ 2 ИЗ 2 — Регион</b>\n\nВыберите область или город.'
        : (objectLink.menuFlow === 'create-filter' ? '<b>ШАГ 1 ИЗ 5 — Категория и локация</b>\n\nВыберите область или город.' : '<b><i>Выберите область мониторинга:</i></b>');
    if (messageId) {
        botInstance.editMessageText(title, {
            chat_id: chatId, message_id: messageId, parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard }
        }).catch(() => botInstance.sendMessage(chatId, title, { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } }));
    } else {
        botInstance.sendMessage(chatId, title, { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } });
    }
};

const lodash = require('lodash');
const fs = require('fs');
const path = require('path');

// Sharp загружается лениво: если зависимость не установлена, бот продолжит работу, а фото-проверка перейдёт на текстовый анализ.
const TelegramBot = require('./telegramCompat.js');
const { addUncaughtExceptionCaptureCallback } = require('process');
const { getAdTelegramPhoto, prepareAdTelegramPhotos } = require('./adMedia.js');
const { createUiController } = require('./uiController.js');
const { createAdminServer } = require('./adminServer.js');
const { createBackup, inspectBackup, restoreBackup } = require('./backup.js');
const systemMetrics = require('./systemMetrics.js');
const { InputFile } = require('grammy');
const { getPublicBaseUrl, getAdminPanelUrl } = require('./publicUrls.js');

details.initialize({
    directoryPath: DIRECTORY_PATH,
    reportDirectory: process.env.AI_REPORT_DIR || undefined,
    baseUrl: getPublicBaseUrl(),
    timezone: process.env.AI_REPORT_TIMEZONE || 'Europe/Minsk'
});

let adminServer = null;
const httpServer = http.createServer((req, res) => {
    try {
        if (adminServer && adminServer.handleRequest(req, res)) return;
        if (details.handleHttpRequest(req, res)) return;
        res.writeHead(HTTP_STATUS.OK, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('KUFAR NOTIFY is running');
    } catch (error) {
        console.error('HTTP request failed:', error.message);
        if (!res.headersSent) { res.writeHead(HTTP_STATUS.INTERNAL_SERVER_ERROR); res.end('Internal server error'); }
        else res.destroy();
    }
});
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HTTP-сервер запущен на порту ${PORT}`);
});

const classesExemplars = [];
const chatIDS = [];
let uiController = null;

let adminIDS = new Set([OWNER_ID]);
let timer = 0;

const bot = new TelegramBot(process.env.TOKEN, { polling: { autoStart: true } });
const filterInputSessions = new Map();
const pendingTelegramImports = new Map();
let maintenanceMode = false;
let maintenanceGatePromise = Promise.resolve();
let releaseMaintenanceGate = null;

const waitForMaintenanceRelease = async () => {
    while (maintenanceMode) await maintenanceGatePromise;
};

const enterMaintenanceMode = async () => {
    if (maintenanceMode) throw new Error('Операция резервного копирования уже выполняется.');
    maintenanceMode = true;
    maintenanceGatePromise = new Promise(resolve => { releaseMaintenanceGate = resolve; });
    try {
        await Promise.all([
            bot.pauseUpdates(),
            typeof secondBotAudit.pauseForMaintenance === 'function'
                ? secondBotAudit.pauseForMaintenance()
                : Promise.resolve()
        ]);
        await Promise.all([...userWriteQueues.values()].map(task => task.catch(() => {})));
    } catch (error) {
        await leaveMaintenanceMode();
        throw error;
    }
};

const leaveMaintenanceMode = async () => {
    if (!maintenanceMode) return;
    maintenanceMode = false;
    const release = releaseMaintenanceGate;
    releaseMaintenanceGate = null;
    if (release) release();
    if (typeof secondBotAudit.resumeFromMaintenance === 'function') secondBotAudit.resumeFromMaintenance();
    bot.resumeUpdates();
};

systemMetrics.initialize(DIRECTORY_PATH);

let MAX_GEMINI_API_KEYS = 5;
const getRuntimeConstant = (key, fallback = getDefaultRuntimeConstant(key)) => adminServer ? (adminServer.getRuntimeConstants()[key] ?? fallback) : fallback;
const getRuntimeNumber = (key, fallback = getDefaultRuntimeNumber(key)) => { const value = Number(getRuntimeConstant(key, fallback)); return Number.isFinite(value) ? value : fallback; };
const runtimeMb = (key, fallback = getDefaultRuntimeNumber(key)) => getRuntimeNumber(key, fallback) * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE;

const GEMINI_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.7-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview'
];

function parseArr(arr) {
    const parsedArr = [];

    for (let i = 0; i < arr.length; i++) {
        let short = arr[i];

        let newImages = [];

        if (Array.isArray(short.images) && short.images.length > 0) {
            for (let i = 0; i < short.images.length; i++) newImages.push(IMAGE_ENDPOINT + short.images[i].path);

            newImages = newImages.map((url, index) => ({
                type: 'photo',
                media: url,
                caption: undefined
            }));
        } else {
            newImages = [{
                type: 'photo',
                media: EMPTY_IMAGE_URL,
                caption: undefined
            }];
        }

        const lodashFinder = (arr, property, key) => lodash.chain(arr).find({ pl: property }).get(key).value();

        const attributes = Array.isArray(short.ad_parameters)
            ? short.ad_parameters
                .filter(param =>
                    param &&
                    typeof param.pl === 'string' &&
                    typeof param.vl === 'string' &&
                    param.vl.trim() !== '' &&
                    ![
                        'Категория',
                        'Подкатегория',
                        'Регион',
                        'Город / Район'
                    ].includes(param.pl.trim())
                )
                .map(param => ({
                    name: param.pl.trim(),
                    value: param.vl.trim()
                }))
            : [];

        const parsedObj = {
            category: parseInt(short.category),
            categoryTxt: lodashFinder(short.ad_parameters, "Категория", "vl") === undefined ? lodashFinder(short.ad_parameters, "Подкатегория", "vl") : lodashFinder(short.ad_parameters, "Категория", "vl"),
            state: parseInt(lodashFinder(short.ad_parameters, "Регион", "v")),
            stateTxt: lodashFinder(short.ad_parameters, "Регион", "vl"),
            town: parseInt(lodashFinder(short.ad_parameters, "Город / Район", "v")),
            townTxt: lodashFinder(short.ad_parameters, "Город / Район", "vl"),
            isPhone: Boolean(short.phone_hidden),
            sellerId: short.account_id || '',
            remunerationType: short.remuneration_type,
            priceByn: parseInt(short.price_byn) / KUFAR_PRICE_MINOR_UNITS_PER_MAJOR,
            title: short.subject,
            link: short.ad_link,
            description: findNotExist(short.body, NOT_EXIST),
            time: short.list_time,
            img: newImages,
            id: short.ad_id,
            attributes,
        };

        parsedArr.push(parsedObj);
    }

    return parsedArr;
}

const getData = async () => {
    let currFetch = await fetchData(API_PAGES_1_4);
    let output = currFetch.ads;

    for (let i = 0; i < ADDITIONAL_PAGES_FOR_LOAD; i++) {
        currFetch = await fetchData(API_PAGE_TEMPLATE + currFetch.pagination.pages[4].token);
        output = mergeArrays(output, currFetch.ads);
    }

    return output;
};

async function startMonitoring() {
    let oldDataFirstPage = await getData();

    let newDataFirstPage = [];
    let newDataSecondsPages = [];
    let newObjects = [];

    while (true) {
        await waitForMaintenanceRelease();
        await delay(KUFAR_MONITORING_LOOP_INTERVAL_MS);
        await waitForMaintenanceRelease();

        newObjects = [];
        newDataFirstPage = await getData();
        await waitForMaintenanceRelease();
        if (!newDataFirstPage.length) continue;

        newObjects = findObjectsNotInArray(newDataFirstPage, oldDataFirstPage);

        if (newObjects.length > 0) {
            let firstTime = new Date().getTime();

            newDataSecondsPages = await getSecondPagesData(newObjects, CONCURRENCY, REGUEST_INTERVAL_START, REGUEST_INTERVAL_END);
            await waitForMaintenanceRelease();

            oldDataFirstPage = newDataFirstPage;

            console.log(executionTime(firstTime) + " секунд парсинг подробных данных об обьявлении - " + newDataSecondsPages.length);

            let parsedArr = parseArr(newDataSecondsPages);
            searchMatch(parsedArr);
        }
    }
}
startMonitoring();

const addFilter = (objectLink, chatId, messageId) => {
    if (!objectLink.category) {
        objectLink.isFilterActive = false;
        bot.sendMessage(chatId, 'Сначала выберите категорию для нового фильтра.');
        return;
    }
    if (!uiController) {
        objectLink.isFilterActive = false;
        bot.sendMessage(chatId, 'Интерфейс ещё запускается. Попробуйте снова через несколько секунд.');
        return;
    }
    objectLink.isFilterActive = true;
    uiController.beginFilterWizard(chatId, objectLink, messageId).catch(error => {
        objectLink.isFilterActive = false;
        console.error('Ошибка запуска мастера создания фильтра:', error.message);
        bot.sendMessage(chatId, 'Не удалось начать создание фильтра. Попробуйте ещё раз.');
    });
};

bot.on('callback_query', async (callbackQuery) => {
    if (uiController && await uiController.handleCallback(callbackQuery)) return;
    const action = callbackQuery.data;
    const msg = callbackQuery.message;
    const chatId = msg.chat.id;

    if (chatIDS.indexOf(chatId) === -1) {
        bot.sendMessage(chatId, "Используйте команду <b>/start</b> сначала", { parse_mode: 'HTML' });
        return;
    }

    const indexOfObject = classesExemplars.findIndex(obj => obj.hasOwnProperty(chatId));
    const objectLink = classesExemplars[indexOfObject][chatId];

    if (action.startsWith('ai_')) {
        bot.answerCallbackQuery(callbackQuery.id).catch(() => {});

        const actionsRequiringKey = new Set([
            'ai_weekly_report', 'ai_audit_help', 'ai_tokens',
            'ai_rejected_toggle', 'ai_explanations_toggle', 'ai_photo_check_toggle',
            'ai_contract_sound_toggle', 'ai_toggle'
        ]);
        const isKeyManagementAction = /^ai_token_(?:manage|delete|delete_yes|rename)_\d+$/.test(action);
        if (adminServer && !adminServer.getPermissions(chatId).aiAllowed && !['ai_cancel_input', 'ai_back'].includes(action)) {
            objectLink.aiFilterEnabled = false;
            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }
        if ((actionsRequiringKey.has(action) || isKeyManagementAction) && getAiApiKeys(objectLink).length === 0) {
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_weekly_report') {
            if (!adminServer.canViewReport(chatId)) { bot.sendMessage(chatId, 'У вас нет доступа к отчёту AI.'); return; }
            sendAiWeeklyReport(chatId).catch(error => console.error('Ошибка отправки AI-отчёта:', error.message));
            return;
        }

        const adReportMatch = action.match(new RegExp(`^ai_report_([a-f0-9]{${REPORT_SECURITY_CONSTANTS.PUBLIC_ID_HEX_LENGTH}})$`, 'i'));
        if (adReportMatch) {
            if (!adminServer.canViewReport(chatId)) { bot.sendMessage(chatId, 'У вас нет доступа к подробным отчётам AI.'); return; }
            const reportEvent = details.getEvent(adReportMatch[1]);
            if (!reportEvent || String(reportEvent.chatId) !== String(chatId)) {
                bot.sendMessage(chatId, 'Подробный отчёт не найден. Возможно, запись отсутствует в журнале.');
            } else {
                sendLongTelegramText(chatId, details.renderTelegramEventText(reportEvent))
                    .catch(error => console.error('Ошибка отправки подробного AI-отчёта:', error.message));
            }
            return;
        }

        if (action === 'ai_audit_help') {
            secondBotAudit.getBotLink()
                .then(auditBotUrl => bot.sendMessage(
                    chatId,
                    '<b>Как сделать комфортнее проверку отсеивания обьявлений</b>\n\nПодключите отдельного бота для аудита AI: он будет присылать все объявления, прошедшие ваши обычные фильтры по категории, цене, тегам и локации, даже те, которые нейронка отклонила.\n\nНастройка отправки неподходящих объявлений в основном боте на аудит не влияет. Решение Gemini повторно запрашиваться не будет. Если AI выключен или произошла ошибка, это будет отмечено в сообщении.\n\nПосле перехода нажмите /start. Чтобы не отвлекаться, откройте настройки уведомлений второго бота в Telegram и отключите их — сообщения останутся в истории чата. В самом основном боте ничего менять не нужно.',
                    {
                        parse_mode: 'HTML',
                        reply_markup: {
                            inline_keyboard: [[{ text: '🔎 Открыть бота для аудита', url: auditBotUrl }]]
                        }
                    }
                ))
                .catch(error => {
                    console.error('Ошибка получения ссылки на аудит-бота:', error.message);
                    bot.sendMessage(chatId, 'Не удалось получить ссылку на аудит-бота. Проверьте TOKEN_2 в файле .env и доступность второго бота.');
                });
            return;
        }

        if (action === 'ai_help') {
            bot.editMessageText('<b>Как получить Gemini API-токен</b>\n\n1. Откройте <a href="https://aistudio.google.com/apikey">Google AI Studio — API keys</a>.\n2. Войдите в Google-аккаунт.\n3. Создайте токен и скопируйте его.\n4. Вернитесь в бот и нажмите «Добавить токен».\n\nТокен проверяется тестовым запросом перед сохранением. Не передавайте его посторонним.', { chat_id: chatId, message_id: msg.message_id, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: '⬅️ Назад', callback_data: 'ai_back' }]] } }).catch(() => {});
            return;
        }

        if (action === 'ai_description') {
            bot.editMessageText('<b>Как работает AI-фильтр</b>\n\nGemini дополнительно оценивает объявления, уже прошедшие обычные фильтры по категории, цене, словам и локации. Параметр «Слать неподходящие» управляет отображением отклонённых AI объявлений в основном чате. Бот-аудит показывает объявления, прошедшие обычные фильтры, включая отклонённые AI. Проверка по фото использует дополнительные обращения к модели и может увеличить задержку и расход лимитов.', { chat_id: chatId, message_id: msg.message_id, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '⬅️ Назад', callback_data: 'ai_back' }]] } }).catch(() => {});
            return;
        }

        if (action === 'ai_cancel_input') {
            objectLink.aiInputMode = '';
            delete objectLink.aiInputMessageId;
            delete objectLink.aiPendingTokenValue;
            delete objectLink.aiPendingRenameIndex;
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_max') {
            bot.sendMessage(chatId, `Достигнут лимит в ${MAX_GEMINI_API_KEYS} токенов. Удалите ненужный токен в разделе управления, чтобы добавить новый.`);
            return;
        }

        if (action === 'ai_api') {
            if (getAiApiKeys(objectLink).length >= MAX_GEMINI_API_KEYS) {
                bot.sendMessage(chatId, `Достигнут лимит в ${MAX_GEMINI_API_KEYS} токенов. Сначала удалите один из имеющихся.`);
                return;
            }

            objectLink.aiInputMode = 'apiKey';
            objectLink.aiInputMessageId = msg.message_id;
            const promptMessage = await bot.editMessageText(`Отправьте Gemini API-токен одним сообщением. Сначала он будет проверен, затем бот попросит задать ему название.\n\nДобавлено токенов: ${getAiApiKeys(objectLink).length}/${MAX_GEMINI_API_KEYS}.\nДля отмены нажмите кнопку или отправьте /c.`, { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text: 'Отмена', callback_data: 'ai_cancel_input' }]] } }).then(() => ({ message_id: msg.message_id })).catch(() => bot.sendMessage(chatId, 'Отправьте Gemini API-токен одним сообщением. Для отмены — /c.'));
            objectLink.aiInputMessageId = promptMessage.message_id || msg.message_id;
            return;
        }

        if (action === 'ai_tokens') {
            sendAiTokensPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_back') {
            objectLink.aiInputMode = '';
            if (uiController) uiController.back(chatId, msg.message_id).catch(() => sendAiPanel(chatId, objectLink, msg.message_id));
            else sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        const tokenManageMatch = action.match(/^ai_token_manage_(\d+)$/);
        if (tokenManageMatch) {
            const tokenIndex = Number(tokenManageMatch[1]);
            const keys = getAiApiKeys(objectLink);
            if (!keys[tokenIndex]) { sendAiTokensPanel(chatId, objectLink, msg.message_id); return; }
            const tokenName = objectLink.aiApiKeyNames && objectLink.aiApiKeyNames[tokenIndex] || `Токен ${tokenIndex + 1}`;
            bot.editMessageText(`<b>${String(tokenName).replace(/[&<>]/g, '')}</b>\n\n${maskAiApiKey(keys[tokenIndex])}\n\nВыберите действие.`, { chat_id: chatId, message_id: msg.message_id, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '✏️ Изменить название', callback_data: `ai_token_rename_${tokenIndex}` }], [{ text: '🗑 Удалить токен', callback_data: `ai_token_delete_${tokenIndex}` }], [{ text: '⬅️ Назад', callback_data: 'ai_tokens' }]] } }).catch(() => {});
            return;
        }

        const renameTokenMatch = action.match(/^ai_token_rename_(\d+)$/);
        if (renameTokenMatch) {
            const tokenIndex = Number(renameTokenMatch[1]);
            if (!getAiApiKeys(objectLink)[tokenIndex]) { sendAiTokensPanel(chatId, objectLink, msg.message_id); return; }
            objectLink.aiInputMode = 'tokenName';
            objectLink.aiPendingRenameIndex = tokenIndex;
            objectLink.aiInputMessageId = msg.message_id;
            await bot.editMessageText('Введите новое название токена. Для отмены нажмите кнопку или отправьте /c.', { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text: 'Отмена', callback_data: 'ai_cancel_input' }]] } }).catch(() => {});
            return;
        }

        const deleteTokenMatch = action.match(/^ai_token_delete_(\d+)$/);

        if (deleteTokenMatch) {
            const tokenIndex = Number(deleteTokenMatch[1]);
            const keys = getAiApiKeys(objectLink);

            if (tokenIndex < 0 || tokenIndex >= keys.length) {
                bot.sendMessage(chatId, 'Этот токен уже отсутствует.');
                return;
            }

            bot.editMessageText(`Точно удалить токен «${String(objectLink.aiApiKeyNames && objectLink.aiApiKeyNames[tokenIndex] || `Токен ${tokenIndex + 1}`).replace(/[&<>]/g, '')}»?`, { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text: '✅ Да, удалить', callback_data: `ai_token_delete_yes_${tokenIndex}` }], [{ text: '❌ Отмена', callback_data: 'ai_tokens' }]] } }).catch(() => {});
            return;
        }

        const deleteTokenYesMatch = action.match(/^ai_token_delete_yes_(\d+)$/);
        if (deleteTokenYesMatch) {
            const tokenIndex = Number(deleteTokenYesMatch[1]);
            const keys = getAiApiKeys(objectLink);
            if (tokenIndex < 0 || tokenIndex >= keys.length) { sendAiTokensPanel(chatId, objectLink, msg.message_id); return; }
            const currentIndex = Number.isInteger(objectLink.aiCurrentKeyIndex) ? objectLink.aiCurrentKeyIndex : 0;
            keys.splice(tokenIndex, 1);
            if (Array.isArray(objectLink.aiApiKeyNames)) objectLink.aiApiKeyNames.splice(tokenIndex, 1);
            objectLink.aiApiKeys = keys;
            delete objectLink.aiApiKey;

            if (keys.length === 0) {
                objectLink.aiFilterEnabled = false;
                objectLink.aiCurrentKeyIndex = 0;
                objectLink.aiAutoDisabled = false;
            } else if (currentIndex > tokenIndex) {
                objectLink.aiCurrentKeyIndex = currentIndex - 1;
            } else if (currentIndex >= keys.length) {
                objectLink.aiCurrentKeyIndex = 0;
            }

            await writeUpdatesToFile(objectLink, chatId);
            await showTransientAiSuccess(chatId, objectLink, '✅ <b>Токен удалён.</b>', keys.length === 0 ? sendAiPanel : sendAiTokensPanel, msg.message_id);
            return;
        }

        if (action === 'ai_prompt') {
            objectLink.aiInputMode = 'prompt';
            objectLink.aiInputMessageId = msg.message_id;
            const currentPrompt = String(objectLink.aiCustomPrompt || '');
            if (currentPrompt && currentPrompt.length > getRuntimeNumber('promptDocumentThresholdCharacters')) {
                bot.sendDocument(chatId, new InputFile(Buffer.from(currentPrompt, 'utf8'), 'current-prompt.txt'), { caption: 'Текущий промпт. Отправьте новый промпт одним сообщением или TXT-файлом.' }).catch(() => {});
            }
            const promptInstruction = await bot.editMessageText(`Отправьте новый промпт одним сообщением или приложите TXT-файл. Чтобы очистить промпт, отправьте точку (.). Промпты принимаются до ${getRuntimeNumber('maxPromptCharacters').toLocaleString('ru-RU')} символов. Для отмены — кнопка или /c.`, { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text: 'Отмена', callback_data: 'ai_cancel_input' }]] } })
                .then(() => ({ message_id: msg.message_id }))
                .catch(() => bot.sendMessage(chatId, 'Отправьте новый промпт одним сообщением или TXT-файлом. Для отмены — /c.'));
            objectLink.aiInputMessageId = promptInstruction.message_id || msg.message_id;
            return;
        }

        if (action === 'ai_rejected_toggle') {

            objectLink.aiSendRejected = !getAiSendRejected(objectLink);
            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_explanations_toggle') {

            objectLink.aiShowExplanations = !getAiShowExplanations(objectLink);
            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_photo_check_toggle') {

            objectLink.aiPhotoCheckEnabled = !getAiPhotoCheckEnabled(objectLink);
            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_contract_sound_toggle') {
            objectLink.aiContractPriceSoundEnabled = !getAiContractPriceSoundEnabled(objectLink);
            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }

        if (action === 'ai_toggle') {
            if (!String(objectLink.aiCustomPrompt || '').trim()) { bot.sendMessage(chatId, 'Сначала добавьте собственный промпт.'); return; }
            objectLink.aiFilterEnabled = !objectLink.aiFilterEnabled;

            if (objectLink.aiFilterEnabled) objectLink.aiAutoDisabled = false;

            writeUpdatesToFile(objectLink, chatId);
            sendAiPanel(chatId, objectLink, msg.message_id);
            return;
        }
    }

    let str = action.slice(0, 4);

    if (objectLink.isFilterActive === true) return;

    if (action === "с_Назад") { changeKeyboard("<i><b>Выберите категорию:</b></i>", categoriesButtons, chatId, msg.message_id, bot); return; }
    if (action === "s_Назад") { changeKeyboard("<i><b>Выберите область мониторинга:</b></i>", statesButtons, chatId, msg.message_id, bot); return; }

    if (action === "s___Вся Беларусь") { changeStateData("", "", "Вся Беларусь", objectLink, chatId, msg.message_id); return; }

    if (str === "c___") {
        const selection = categoriesSwitch(action, objectLink);
        if (objectLink.menuFlow === 'create-filter') selection[0] = `<b>ШАГ 1 ИЗ 5 — ${selection[0].replace(/<[^>]*>/g, '')}</b>`;
        changeKeyboard(...selection, chatId, msg.message_id, bot);
    }

    if (str === "с_01") changeCategoryData(...subCategories_01_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_02") changeCategoryData(...subCategories_02_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_15") changeCategoryData(...subCategories_15_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_16") changeCategoryData(...subCategories_16_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_17") changeCategoryData(...subCategories_17_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_05") changeCategoryData(...subCategories_05_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_08") changeCategoryData(...subCategories_08_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_19") changeCategoryData(...subCategories_19_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_18") changeCategoryData(...subCategories_18_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_12") changeCategoryData(...subCategories_12_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_21") changeCategoryData(...subCategories_21_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_03") changeCategoryData(...subCategories_03_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_14") changeCategoryData(...subCategories_14_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_10") changeCategoryData(...subCategories_10_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_04") changeCategoryData(...subCategories_04_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_09") changeCategoryData(...subCategories_09_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_11") changeCategoryData(...subCategories_11_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_20") changeCategoryData(...subCategories_20_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_06") changeCategoryData(...subCategories_06_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_13") changeCategoryData(...subCategories_13_Switch(action), objectLink, chatId, bot, msg.message_id);
    if (str === "с_07") changeCategoryData(...subCategories_07_Switch(action), objectLink, chatId, bot, msg.message_id);

    if (str === "s___") {
        const selection = statesSwitch(action, objectLink);
        if (objectLink.menuFlow === 'create-filter') selection[0] = `<b>ШАГ 1 ИЗ 5 — ${selection[0]}</b>`;
        if (Number.isInteger(objectLink.uiEditFilterIndex)) selection[1] = [...selection[1], [{ text: 'Отмена', callback_data: 'ui:cancel-category' }]];
        changeKeyboard(...selection, chatId, msg.message_id, bot);
    }

    if (str === "s_07") changeStateData(...subStatesMinskSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_01") changeStateData(...subStatesBrestskayaSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_02") changeStateData(...subStatesGomelskayaSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_03") changeStateData(...subStatesGrodnenskayaSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_04") changeStateData(...subStatesMogilevskayaSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_05") changeStateData(...subStatesMinskayaSwitch(action), objectLink, chatId, msg.message_id);
    if (str === "s_06") changeStateData(...subStatesVitebskayaSwitch(action), objectLink, chatId, msg.message_id);
});

const userWriteQueues = new Map();
const writeUpdatesToFile = (objectLink, chatId) => {
    fs.mkdirSync(DIRECTORY_PATH, { recursive: true });
    const filePath = path.join(DIRECTORY_PATH, `${chatId}.json`);
    const previous = userWriteQueues.get(String(chatId)) || Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
        const jsonData = JSON.stringify(objectLink, null, 2);
        const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        await fs.promises.writeFile(tempPath, jsonData, { encoding: 'utf8', mode: 0o600 });
        await fs.promises.rename(tempPath, filePath);
    }).catch(error => {
        console.error(`Ошибка атомарного сохранения пользователя ${chatId}:`, error.message);
        throw error;
    });
    userWriteQueues.set(String(chatId), next);
    next.finally(() => { if (userWriteQueues.get(String(chatId)) === next) userWriteQueues.delete(String(chatId)); }).catch(() => {});
    return next;
};

const readDataFromFiles = ({ reset = false } = {}) => {
    try {
        fs.mkdirSync(DIRECTORY_PATH, { recursive: true });
        if (reset) {
            chatIDS.length = 0;
            classesExemplars.length = 0;
            adminIDS = new Set([OWNER_ID]);
        }

        if (fs.existsSync(ADMINS_FILE)) {
            const savedAdmins = JSON.parse(fs.readFileSync(ADMINS_FILE, 'utf8'));
            if (Array.isArray(savedAdmins)) adminIDS = new Set([OWNER_ID, ...savedAdmins.map(Number).filter(Number.isFinite)]);
        }

        const files = fs.readdirSync(DIRECTORY_PATH);

        files.forEach(file => {
            if (path.extname(file) !== '.json' || file === path.basename(ADMINS_FILE)) return;

            const baseName = path.basename(file, ".json");
            if (!/^\d+$/.test(baseName)) return;

            try {
                const parsedJson = JSON.parse(fs.readFileSync(path.join(DIRECTORY_PATH, file), 'utf8'));

                if (parsedJson.timeOfExecution && parsedJson.timeOfExecution !== "-") parsedJson.timeOfExecution = new Date(parsedJson.timeOfExecution);
                if (parsedJson.lastTimeBan && parsedJson.lastTimeBan !== 0) parsedJson.lastTimeBan = new Date(parsedJson.lastTimeBan);

                const exemplar = new personalOptions(
                    parsedJson.categoryTxt,
                    parsedJson.category,
                    parsedJson.subCategory,
                    parsedJson.placeTxt,
                    parsedJson.state,
                    parsedJson.town,
                    parsedJson.filters,
                    parsedJson.arrForAlarms,
                    parsedJson.statusText,
                    parsedJson.timeOfExecution,
                    parsedJson.bansCount,
                    parsedJson.ban,
                    parsedJson.lastTimeBan
                );

                const savedAiApiKeys = Array.isArray(parsedJson.aiApiKeys)
                    ? parsedJson.aiApiKeys
                    : (parsedJson.aiApiKey ? [parsedJson.aiApiKey] : '');

                exemplar.aiApiKeys = [...new Set(
                    (Array.isArray(savedAiApiKeys) ? savedAiApiKeys : [])
                        .filter(key => typeof key === 'string')
                        .map(key => key.trim())
                        .filter(Boolean)
                )].slice(0, getRuntimeNumber('maxGeminiApiKeys'));

                exemplar.aiCurrentKeyIndex = Number.isInteger(parsedJson.aiCurrentKeyIndex) ? parsedJson.aiCurrentKeyIndex : 0;

                if (exemplar.aiCurrentKeyIndex < 0 || exemplar.aiCurrentKeyIndex >= exemplar.aiApiKeys.length) {
                    exemplar.aiCurrentKeyIndex = 0;
                }

                exemplar.aiCurrentModelIndex = Number.isInteger(parsedJson.aiCurrentModelIndex) ? parsedJson.aiCurrentModelIndex : 0;

                if (exemplar.aiCurrentModelIndex < 0 || exemplar.aiCurrentModelIndex >= GEMINI_MODELS.length) {
                    exemplar.aiCurrentModelIndex = 0;
                }

                exemplar.aiAutoDisabled = Boolean(parsedJson.aiAutoDisabled);
                exemplar.aiCustomPrompt = parsedJson.aiCustomPrompt || '';
                exemplar.aiApiKeyNames = Array.isArray(parsedJson.aiApiKeyNames) ? parsedJson.aiApiKeyNames.slice(0, exemplar.aiApiKeys.length).map(value => String(value || '').slice(0, getRuntimeNumber('maxGeminiTokenNameLength'))) : [];
                while (exemplar.aiApiKeyNames.length < exemplar.aiApiKeys.length) exemplar.aiApiKeyNames.push(`Токен ${exemplar.aiApiKeyNames.length + 1}`);
                exemplar.profile = parsedJson.profile && typeof parsedJson.profile === 'object' ? parsedJson.profile : {};
                exemplar.createdAt = parsedJson.createdAt || new Date().toISOString();
                exemplar.adminBlocked = Boolean(parsedJson.adminBlocked);
                exemplar.aiFilterEnabled = Boolean(parsedJson.aiFilterEnabled && exemplar.aiApiKeys.length);

                exemplar.aiSendRejected = Boolean(parsedJson.aiSendRejected);
                exemplar.aiShowExplanations = Boolean(parsedJson.aiShowExplanations);
                exemplar.aiPhotoCheckEnabled = Boolean(parsedJson.aiPhotoCheckEnabled);
                exemplar.aiContractPriceSoundEnabled = parsedJson.aiContractPriceSoundEnabled !== false;

                delete exemplar.aiApiKey;

                chatIDS.push(Number(baseName));
                classesExemplars.push({ [baseName]: exemplar });
            } catch (error) {
                console.error('Ошибка чтения пользовательского файла:', file, error.message);
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки данных:', error.message);
    }
};
readDataFromFiles();

const saveAdmins = () => {
    try {
        adminIDS.add(OWNER_ID);
        fs.mkdirSync(DIRECTORY_PATH, { recursive: true });
        fs.writeFileSync(ADMINS_FILE, JSON.stringify([...adminIDS], null, 2));
    } catch (error) {
        console.error('Ошибка сохранения администраторов:', error.message);
    }
};

const findUserById = (id) => {
    const index = classesExemplars.findIndex(item => Object.prototype.hasOwnProperty.call(item, String(id)));
    return index === -1 ? null : classesExemplars[index][String(id)];
};

const DEFAULT_AI_PROMPT = 'Отбирай только объявления, которые действительно соответствуют интересам пользователя. Учитывай название, описание, цену, категорию и локацию. Исключай нерелевантные объявления, дубликаты, услуги вместо товаров и объявления, в которых товар явно не соответствует запросу. Если сомневаешься, не включай объявление.';



const getAiApiKeys = objectLink => {
    if (Array.isArray(objectLink.aiApiKeys)) return objectLink.aiApiKeys;
    return objectLink.aiApiKey ? [objectLink.aiApiKey] : [];
};

const getAiPrompt = objectLink => String(objectLink.aiCustomPrompt || DEFAULT_AI_PROMPT).trim();

const sendLongTelegramText = async (chatId, text, chunkSize = getRuntimeNumber('telegramTextChunkSize')) => {
    let remaining = String(text || '');

    while (remaining.length > 0) {
        let splitAt = Math.min(chunkSize, remaining.length);

        if (remaining.length > chunkSize) {
            const newlineIndex = remaining.lastIndexOf('\n', chunkSize - 1);

            if (newlineIndex >= chunkSize * 0.6) splitAt = newlineIndex + 1;
        }

        const part = remaining.slice(0, splitAt);
        remaining = remaining.slice(splitAt);

        await bot.sendMessage(chatId, part);

        if (remaining.length > 0) await delay(getRuntimeNumber('telegramTextChunkDelayMs'));
    }
};

const getAiSendRejected = objectLink => Boolean(objectLink.aiSendRejected);

const getAiShowExplanations = objectLink => Boolean(objectLink.aiShowExplanations);

// По умолчанию выключено, чтобы существующим пользователям не добавлять новые API-запросы неожиданно.
const getAiPhotoCheckEnabled = objectLink => Boolean(objectLink.aiPhotoCheckEnabled);

// Для старых профилей звук договорных объявлений включён по умолчанию.
const getAiContractPriceSoundEnabled = objectLink => objectLink.aiContractPriceSoundEnabled !== false;

const maskAiApiKey = key => key.length <= 8 ? `${key.slice(0, 2)}…` : `${key.slice(0, 4)}…${key.slice(-4)}`;

const getAiKeyboard = (objectLink, chatId) => {
    const keys = getAiApiKeys(objectLink);
    const hasKeys = keys.length > 0;
    const hasPrompt = Boolean(String(objectLink.aiCustomPrompt || '').trim());
    const enabled = Boolean(objectLink.aiFilterEnabled);
    const keyboard = [];

    if (adminServer && !adminServer.getPermissions(chatId).aiAllowed) {
        return { reply_markup: { inline_keyboard: [[{ text: '⬅️ Назад', callback_data: 'ai_back' }]] } };
    }

    if (!hasKeys) keyboard.push([{ text: `➕ Добавить токен (${keys.length}/${MAX_GEMINI_API_KEYS})`, callback_data: 'ai_api' }]);
    if (!hasPrompt) keyboard.push([{ text: '✍️ Добавить промпт', callback_data: 'ai_prompt' }]);
    if (!hasKeys) keyboard.push([{ text: 'ℹ️ Как получить токен', callback_data: 'ai_help' }]);

    if (hasKeys && hasPrompt) {
        keyboard.push([{ text: enabled ? '🔴 Выключить AI-фильтр' : '🟢 Включить AI-фильтр', callback_data: 'ai_toggle' }]);
        keyboard.push([
            { text: '✍️ Изменить промпт', callback_data: 'ai_prompt' },
            { text: '🗂 Управление токенами', callback_data: 'ai_tokens' }
        ]);
        keyboard.push([
            { text: getAiSendRejected(objectLink) ? '🔇 Неподходящие: ВКЛ' : '🚫 Неподходящие: ВЫКЛ', callback_data: 'ai_rejected_toggle' },
            { text: getAiShowExplanations(objectLink) ? '📝 Пояснения: ВКЛ' : '📝 Пояснения: ВЫКЛ', callback_data: 'ai_explanations_toggle' }
        ]);
        keyboard.push([
            { text: getAiPhotoCheckEnabled(objectLink) ? '🖼 Фото: ВКЛ' : '🖼 Фото: ВЫКЛ', callback_data: 'ai_photo_check_toggle' },
            { text: getAiContractPriceSoundEnabled(objectLink) ? '🔔 Договорная: ВКЛ' : '🔕 Договорная: ВЫКЛ', callback_data: 'ai_contract_sound_toggle' }
        ]);
        if (adminServer && adminServer.canViewReport(chatId)) {
            keyboard.push([{ text: '📊 Отчёт о работе AI', callback_data: 'ai_weekly_report' }]);
        }
        keyboard.push([
            { text: '🤖 Бот-аудит', callback_data: 'ui:audit' },
            { text: 'ℹ️ О настройках AI', callback_data: 'ai_description' }
        ]);
    } else if (hasKeys && !hasPrompt) {
        keyboard.push([{ text: '🗂 Управление токенами', callback_data: 'ai_tokens' }]);
    } else if (!hasKeys && hasPrompt) {
        keyboard.push([{ text: '➕ Добавить токен', callback_data: 'ai_api' }]);
        keyboard.push([{ text: '✍️ Изменить промпт', callback_data: 'ai_prompt' }]);
    }

    // После полной настройки токены добавляются только через «Управление токенами».
    if (hasKeys && !hasPrompt && keys.length < MAX_GEMINI_API_KEYS) {
        keyboard.push([{ text: `➕ Добавить токен (${keys.length}/${MAX_GEMINI_API_KEYS})`, callback_data: 'ai_api' }]);
    }
    keyboard.push([{ text: '⬅️ Назад', callback_data: 'ai_back' }]);
    return { reply_markup: { inline_keyboard: keyboard } };
};
const sendAiTokensPanel = (chatId, objectLink, messageId) => {
    const keys = getAiApiKeys(objectLink);
    const names = Array.isArray(objectLink.aiApiKeyNames) ? objectLink.aiApiKeyNames : [];
    const currentIndex = keys.length
        ? ((Number.isInteger(objectLink.aiCurrentKeyIndex) ? objectLink.aiCurrentKeyIndex : 0) % keys.length + keys.length) % keys.length
        : -1;
    const text = `<b>Управление Gemini-токенами</b>\n\nДобавлено токенов: <b>${keys.length}/${MAX_GEMINI_API_KEYS}</b>\n\nВыберите токен, чтобы изменить его название или удалить. Полные значения ключей не отображаются.`;
    const keyboard = keys.map((key, index) => [{
        text: `${index === currentIndex ? '▶️ ' : ''}${String(names[index] || `Токен ${index + 1}`).slice(0, getRuntimeNumber('maxGeminiTokenNameDisplayLength'))} (${maskAiApiKey(key)})`,
        callback_data: `ai_token_manage_${index}`
    }]);
    if (keys.length < MAX_GEMINI_API_KEYS) keyboard.push([{ text: '➕ Добавить токен', callback_data: 'ai_api' }]);
    keyboard.push([{ text: '⬅️ Назад', callback_data: 'ai_back' }]);
    const options = { chat_id: chatId, parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } };
    if (messageId) return bot.editMessageText(text, { ...options, message_id: messageId }).then(() => ({ message_id: messageId })).catch(() => bot.sendMessage(chatId, text, { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } }));
    return bot.sendMessage(chatId, text, { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } });
};
const sendAiPanel = (chatId, objectLink, messageId) => {
    const keys = getAiApiKeys(objectLink);
    const hasKeys = keys.length > 0;
    const hasPrompt = Boolean(String(objectLink.aiCustomPrompt || '').trim());
    const allowed = !adminServer || adminServer.getPermissions(chatId).aiAllowed;
    const status = !allowed ? 'Доступ к AI ограничен администратором'
        : (!hasKeys || !hasPrompt ? 'Не настроен'
            : (objectLink.aiAutoDisabled ? '⚠️ Проблемы с API'
                : (objectLink.aiFilterEnabled ? '🟢 Запущен' : '⏸️ Остановлен')));
    let text;
    if (!allowed) {
        text = `<b>AI-фильтр объявлений</b>\n\nСтатус: <b>${status}</b>\nДля этого пользователя AI отключён в настройках доступа.`;
    } else {
        const promptStatus = hasPrompt ? 'Пользовательский промпт добавлен' : 'Промпт ещё не добавлен';
        const setup = !hasKeys && !hasPrompt
            ? 'Для начала добавьте Gemini API-токен и промпт. Токен проверяется до сохранения.'
            : (!hasKeys ? 'Добавьте Gemini API-токен. После проверки станет доступно включение фильтра.'
                : (!hasPrompt ? 'Добавьте промпт одним сообщением или TXT-файлом. До этого AI-фильтр не запускается.' : 'Настройте режим уведомлений и дополнительные проверки.'));
        const settings = hasKeys && hasPrompt
            ? `\nНеподходящие объявления: <b>${getAiSendRejected(objectLink) ? 'отправлять' : 'не отправлять'}</b>\nПояснения AI: <b>${getAiShowExplanations(objectLink) ? 'включены' : 'выключены'}</b>\nПроверка по фото: <b>${getAiPhotoCheckEnabled(objectLink) ? 'включена' : 'выключена'}</b>\nУведомление о договорной цене: <b>${getAiContractPriceSoundEnabled(objectLink) ? 'включено' : 'выключено'}</b>` : '';
        text = `<b>AI-фильтр объявлений (Gemini)</b>\n\nСтатус: <b>${status}</b>\nТокенов: <b>${keys.length}/${MAX_GEMINI_API_KEYS}</b>\nПромпт: <b>${promptStatus}</b>${settings}\n\n${setup}`;
    }
    const keyboard = getAiKeyboard(objectLink, chatId);
    const options = { chat_id: chatId, parse_mode: 'HTML', ...keyboard };
    if (messageId) return bot.editMessageText(text, { ...options, message_id: messageId }).catch(() => bot.sendMessage(chatId, text, options));
    return bot.sendMessage(chatId, text, options);
};

const showTransientAiSuccess = async (chatId, objectLink, successText, renderPanel = sendAiPanel, preferredMessageId = null, forceNewMessage = false) => {
    let messageId = forceNewMessage
        ? null
        : (preferredMessageId || objectLink.aiInputMessageId || (uiController && uiController.currentMessageId(chatId)));
    if (messageId) {
        try {
            await bot.editMessageText(successText, { chat_id: chatId, message_id: messageId, parse_mode: 'HTML', reply_markup: { inline_keyboard: [] } });
        } catch (_) {
            messageId = null;
        }
    }
    if (!messageId) {
        const sent = await bot.sendMessage(chatId, successText, { parse_mode: 'HTML' });
        messageId = sent.message_id;
    }
    await delay(getRuntimeNumber('successNoticeDurationMs'));
    const rendered = await renderPanel(chatId, objectLink, messageId);
    const finalMessageId = rendered && rendered.message_id ? rendered.message_id : messageId;
    if (objectLink) delete objectLink.aiInputMessageId;
    if (uiController && typeof uiController.updateMessageId === 'function') uiController.updateMessageId(chatId, finalMessageId);
    return finalMessageId;
};

const sendAiWeeklyReport = async chatId => {
    try {
        const report = await details.createWeeklyReportLink(chatId);
        const summary = report.summary;
        await bot.sendMessage(
            chatId,
            `📊 <b>Отчёт о работе AI за последнюю неделю</b>\n\nОбработано: <b>${summary.total}</b>\n✅ Принято: <b>${summary.accepted}</b>\n↘ Отклонено: <b>${summary.rejected}</b>\n🔴 Ошибки: <b>${summary.errors}</b>\n🔵 Уведомления: <b>${summary.notices}</b>\n\nНажмите кнопку ниже, чтобы открыть интерактивный HTML-отчёт в браузере. Файл скачивать не нужно. Ссылка действует ${getRuntimeNumber('weeklyReportTokenTtlHours')} ч.`,
            {
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [[{ text: '🌐 Открыть отчёт в браузере', url: report.url }]]
                },
                disable_web_page_preview: true
            }
        );
    } catch (error) {
        console.error('Ошибка формирования ссылки на недельный AI-отчёт:', error.message);
        await bot.sendMessage(chatId, `Не удалось открыть HTML-отчёт. ${error.message || 'Проверьте настройки публичного HTTPS-адреса.'}`);
    }
};

const DATA_DIRECTORY_ABSOLUTE = path.resolve(process.env.DATA_DIRECTORY || DIRECTORY_PATH);

const applyAdminPermissionsToUsers = async () => {
    if (!adminServer) return;
    const writes = [];
    for (const item of classesExemplars) {
        const chatId = Object.keys(item)[0];
        const user = item[chatId];
        const permissions = adminServer.getPermissions(chatId);
        let changed = false;
        if (user.adminBlocked !== Boolean(permissions.blocked)) {
            user.adminBlocked = Boolean(permissions.blocked);
            changed = true;
        }
        if (permissions.blocked && user.statusText !== user.statusesTxtObj.monitoringOff) {
            user.statusText = user.statusesTxtObj.monitoringOff;
            user.timeOfExecution = '-';
            user.arrForAlarms = [];
            changed = true;
        }
        if (!permissions.aiAllowed && user.aiFilterEnabled) {
            user.aiFilterEnabled = false;
            changed = true;
        }
        if ((!permissions.auditAllowed || permissions.blocked) && secondBotAudit.setSubscriberEnabled) {
            secondBotAudit.setSubscriberEnabled(chatId, false);
        }
        if (changed) writes.push(writeUpdatesToFile(user, chatId));
    }
    await Promise.all(writes);
};

const clearUserData = async chatId => {
    const id = String(chatId);
    const user = findUserById(id);
    if (user) {
        user.statusText = user.statusesTxtObj.monitoringOff;
        user.timeOfExecution = '-';
        user.arrForAlarms = [];
        await writeUpdatesToFile(user, id).catch(() => {});
    }
    await fs.promises.rm(path.join(DATA_DIRECTORY_ABSOLUTE, `${id}.json`), { force: true });
    await fs.promises.rm(path.join(DATA_DIRECTORY_ABSOLUTE, 'ai-details', `${id}.jsonl`), { force: true });
    const index = classesExemplars.findIndex(item => Object.prototype.hasOwnProperty.call(item, id));
    if (index >= 0) classesExemplars.splice(index, 1);
    const chatIndex = chatIDS.findIndex(value => String(value) === id);
    if (chatIndex >= 0) chatIDS.splice(chatIndex, 1);
    if (secondBotAudit.removeSubscriber) secondBotAudit.removeSubscriber(id);
    else if (secondBotAudit.setSubscriberEnabled) secondBotAudit.setSubscriberEnabled(id, false);
    if (adminServer && typeof adminServer.clearConversation === 'function') {
        await adminServer.clearConversation(id).catch(error => console.error('[admin] Cannot clear user conversation:', error.message));
    }
    details.initialize({
        directoryPath: DIRECTORY_PATH,
        reportDirectory: process.env.AI_REPORT_DIR || undefined,
        baseUrl: getPublicBaseUrl(),
        timezone: process.env.AI_REPORT_TIMEZONE || 'Europe/Minsk'
    });
};

adminServer = createAdminServer({
    dataDirectory: DATA_DIRECTORY_ABSOLUTE,
    bot,
    getUser: id => findUserById(id),
    getUsers: () => classesExemplars.map(item => {
        const id = Object.keys(item)[0];
        return { id, user: item[id] };
    }),
    saveUser: (user, id) => writeUpdatesToFile(user, id),
    clearUserData,
    isTelegramAdmin: chatId => adminIDS.has(Number(chatId)) || Number(chatId) === Number(OWNER_ID),
    beforeBackup: enterMaintenanceMode,
    afterBackup: leaveMaintenanceMode,
    beforeRestore: enterMaintenanceMode,
    afterRestore: leaveMaintenanceMode,
    onPermissionChange: async (chatId, permissions) => {
        const user = findUserById(chatId);
        if (user) {
            user.adminBlocked = Boolean(permissions.blocked);
            if (!permissions.aiAllowed) user.aiFilterEnabled = false;
            if (permissions.blocked) {
                user.statusText = user.statusesTxtObj.monitoringOff;
                user.timeOfExecution = '-';
                user.arrForAlarms = [];
            }
            if ((!permissions.auditAllowed || permissions.blocked) && secondBotAudit.setSubscriberEnabled) {
                secondBotAudit.setSubscriberEnabled(chatId, false);
            }
            await writeUpdatesToFile(user, chatId);
        }
    },
    onConstantsChange: async values => {
        MAX_GEMINI_API_KEYS = values.maxGeminiApiKeys;
        if (typeof secondBotAudit.setRuntimeConstants === 'function') secondBotAudit.setRuntimeConstants(() => adminServer.getRuntimeConstants());
        details.refreshRuntimeSettings();
        systemMetrics.refreshRuntimeSettings();
    },
    onRestore: async result => {
        await Promise.all([...userWriteQueues.values()].map(task => task.catch(() => {})));
        readDataFromFiles({ reset: true });
        await adminServer.reload();
        await applyAdminPermissionsToUsers();
        const constants = adminServer.getRuntimeConstants();
        MAX_GEMINI_API_KEYS = constants.maxGeminiApiKeys;
            if (typeof secondBotAudit.setRuntimeConstants === 'function') secondBotAudit.setRuntimeConstants(() => adminServer.getRuntimeConstants());
        if (typeof secondBotAudit.reloadSubscribers === 'function') secondBotAudit.reloadSubscribers();
        details.initialize({
            directoryPath: DIRECTORY_PATH,
            reportDirectory: process.env.AI_REPORT_DIR || undefined,
            baseUrl: getPublicBaseUrl(),
            timezone: process.env.AI_REPORT_TIMEZONE || 'Europe/Minsk'
        });
        console.log(`[backup] Restore complete: ${result.scope}, ${result.restoredFiles} files`);
    }
});

adminServer.ready.then(async () => {
    const constants = adminServer.getRuntimeConstants();
    MAX_GEMINI_API_KEYS = constants.maxGeminiApiKeys;
    if (typeof secondBotAudit.setRuntimeConstants === 'function') secondBotAudit.setRuntimeConstants(() => adminServer.getRuntimeConstants());
    details.refreshRuntimeSettings();
    systemMetrics.refreshRuntimeSettings();
    await applyAdminPermissionsToUsers();
}).catch(error => console.error('[admin] Initialisation failed:', error.message));

uiController = createUiController({
    bot,
    getUser: id => findUserById(id),
    saveUser: (user, id) => writeUpdatesToFile(user, id),
    isAdmin: id => adminIDS.has(Number(id)) || Number(id) === Number(OWNER_ID),
    isOwner: id => Number(id) === Number(OWNER_ID),
    adminUrl: getAdminPanelUrl(),
    appVersion: require('./package.json').version,
    contactInfo: process.env.CONTACT_INFO || 'Контактные данные администратора не настроены.',
    getMaxFilters: () => getRuntimeConstant('maxFiltersPerUser'),
    getSuccessNoticeDuration: () => getRuntimeNumber('successNoticeDurationMs'),
    showAiPanel: sendAiPanel,
    getAuditStatus: async chatId => {
        const allowed = adminServer.getPermissions(chatId).auditAllowed;
        const status = secondBotAudit.getSubscriberStatus ? secondBotAudit.getSubscriberStatus(chatId) : { everStarted: false, enabled: false };
        return { ...status, enabled: allowed && Boolean(status.enabled), allowed };
    },
    setAuditEnabled: async (chatId, enabled) => {
        if (!adminServer.getPermissions(chatId).auditAllowed) throw new Error('Доступ к боту-аудиту ограничен администратором.');
        return secondBotAudit.setSubscriberEnabled ? secondBotAudit.setSubscriberEnabled(chatId, enabled) : false;
    },
    getAuditBotLink: () => secondBotAudit.getBotLink(),
    exportBackup: async (chatId, scope) => {
        const backup = await createBackup({ dataDirectory: DATA_DIRECTORY_ABSOLUTE, scope: 'user', userId: chatId });
        await bot.sendDocument(chatId, new InputFile(backup.buffer, backup.filename), { caption: 'Резервная копия вашей конфигурации KUFAR NOTIFY. Храните файл в безопасном месте: он содержит ваш Gemini API-токен.' });
    },
    importBackup: async (chatId, message) => {
        try {
            const document = message.document;
            if (!document || !String(document.file_name || '').toLowerCase().endsWith('.zip')) throw new Error('Поддерживается только ZIP-файл резервной копии.');
            if (Number(document.file_size || 0) > getRuntimeNumber('telegramFileMaxSizeMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE) throw new Error(`Размер файла превышает ${getRuntimeNumber('telegramFileMaxSizeMb')} МБ.`);
            const fileUrl = await bot.getFileLink(document.file_id);
            const response = await fetch(String(fileUrl), { signal: AbortSignal.timeout(getRuntimeNumber('telegramFileDownloadTimeoutMs')) });
            if (!response.ok) throw new Error(`Не удалось скачать файл из Telegram (HTTP ${response.status}).`);
            const buffer = Buffer.from(await response.arrayBuffer());
            if (buffer.length > getRuntimeNumber('adminMaxBackupBodyMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE) throw new Error(`Размер файла превышает ${getRuntimeNumber('adminMaxBackupBodyMb')} МБ.`);
            const inspected = await inspectBackup(buffer);
            if (inspected.manifest.scope !== 'user') throw new Error('В меню пользователя можно восстановить только личную конфигурацию. Полные резервные копии восстанавливаются через админ-панель.');
            if (String(inspected.manifest.userId) !== String(chatId)) throw new Error('Эта резервная копия принадлежит другому Telegram-пользователю.');
            pendingTelegramImports.set(String(chatId), buffer);
            return { ok: true, scope: inspected.manifest.scope, files: inspected.manifest.files.length, createdAt: inspected.manifest.createdAt };
        } catch (error) {
            return { ok: false, error: error.message };
        }
    },
    confirmImportBackup: async chatId => {
        const buffer = pendingTelegramImports.get(String(chatId));
        if (!buffer) {
            await bot.sendMessage(chatId, 'Архив не найден. Запустите импорт заново.');
            return;
        }
        pendingTelegramImports.delete(String(chatId));
        await Promise.all([...userWriteQueues.values()].map(task => task.catch(() => {})));
        const result = await restoreBackup({ dataDirectory: DATA_DIRECTORY_ABSOLUTE, buffer, createSafetyBackup: true, expectedUserId: chatId });
        readDataFromFiles({ reset: true });
        const user = findUserById(chatId);
        await bot.sendMessage(chatId, `✅ Восстановление завершено. Файлов: ${result.restoredFiles}.`);
        await delay(getRuntimeNumber('successNoticeDurationMs'));
        if (user) await uiController.startMain(chatId, user);
    },
    canViewAiReport: chatId => adminServer.canViewReport(chatId),
    getMaxFilters: () => Number(getRuntimeConstant('maxFiltersPerUser'))
});

const getMaxAiReasonWords = () => getRuntimeNumber('maxAiReasonWords');

const limitAiReasonWords = value => {
    const words = String(value || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
    return words.slice(0, getMaxAiReasonWords()).join(' ');
};

const buildGeminiSystemPrompt = (prompt, mode = 'standard') => {
    const standardSystemPrompt = `${prompt}\n\nОБЯЗАТЕЛЬНЫЕ ТЕХНИЧЕСКИЕ ПРАВИЛА ОТВЕТА:\n1. Оцени каждое объявление отдельно и реши, соответствует ли оно интересам пользователя и заданному промпту.\n2. Используй только ID из входного списка. Не придумывай, не изменяй и не переставляй ID между объявлениями.\n3. Верни строго валидный JSON без Markdown, пояснений и текста вокруг. Формат: {"decisions":[{"id":"ID_1","keep":true,"reason":"Краткая причина решения"}]}.\n4. Верни ровно одно решение для каждого входного объявления. Не пропускай объявления.\n5. Поле keep должно быть true, если объявление подходит и его следует оставить, или false, если оно не подходит.\n6. В поле reason напиши короткое объяснение решения на русском языке, желательно одним предложением и не более ${getMaxAiReasonWords()} слов.\n7. Если keep=true, объясни, какие признаки объявления соответствуют запросу пользователя. Если keep=false, объясни конкретную причину несоответствия.\n8. Используй двухэтапный анализ информации об объявлении. СНАЧАЛА анализируй основную информацию: название (title), описание (description), цену, категорию и локацию. Если этих данных достаточно, чтобы уверенно оценить соответствие объявления запросу пользователя, принимай решение на их основании. Не используй дополнительные характеристики attributes без необходимости и не ищи в них дополнительные причины для отклонения подходящего объявления. ТОЛЬКО ЕСЛИ основной информации недостаточно, она неоднозначна или не позволяет уверенно определить важные характеристики товара, обратись к полю attributes. Используй его исключительно для уточнения конкретных недостающих сведений: типа товара, объёма памяти, форм-фактора, состояния и других характеристик. Дополнительные атрибуты являются вспомогательным источником, а не заменой основной информации. Не позволяй им без необходимости менять решение, уже обоснованное достаточными основными данными. Если основная информация прямо противоречит атрибутам, не игнорируй это противоречие и не делай необоснованных выводов. Если и после проверки атрибутов данных недостаточно, прямо укажи это в причине решения. Не выдумывай отсутствующие факты.9. Не добавляй длинные рассуждения. Нужна только краткая причина, понятная пользователю и полезная для корректировки промпта.\n10. Если данных недостаточно, прямо укажи это в причине вместо догадок.\n11. Если входной список пуст, верни {"decisions":[]}.\n12. ID всегда должны быть строками, поле keep — логическим значением, поле reason — строкой.`;

    if (mode === 'triage') {
        return `${prompt}\n\nРЕЖИМ ПЕРВОГО ЭТАПА — ОПРЕДЕЛЕНИЕ НЕОПРЕДЕЛЁННЫХ ОБЪЯВЛЕНИЙ:\n` +
            `Оцени сначала основную информацию: название, описание, цену, категорию и локацию. К attributes обращайся только тогда, когда основной информации недостаточно для уточнения конкретных характеристик; не позволяй атрибутам без необходимости менять уже обоснованное решение. Не анализируй фотографии на этом этапе.\n` +
            `Верни строго JSON формата {\"decisions\":[{\"id\":\"ID_1\",\"keep\":true,\"reason\":\"Краткая причина\"}],\"additionalResearch\":[\"ID_3\"]}.\n` +
            `decisions содержит окончательные решения ТОЛЬКО для объявлений, которые можно уверенно оценить по имеющимся данным.\n` +
            `Если по имеющимся фактам нельзя с достаточной уверенностью принять решение — например, не хватает существенной информации о самом товаре, его модели, состоянии, комплектности или важной характеристике — добавь ID в массив additionalResearch и НЕ добавляй это объявление в decisions. Недостаток данных или неоднозначность сами по себе не означают, что объявление плохое. Не выдумывай факты.\n` +
            `Если объявление явно не подходит по запросу или есть конкретный факт несоответствия, отклони его обычным решением keep=false; не отправляй такие объявления на дополнительное исследование без причины.\n` +
            `Каждый входной ID должен находиться ровно в одном месте: либо в decisions, либо в additionalResearch. Не дублируй ID. additionalResearch — массив строковых ID из входного списка, не объекты и не описания. Не выдумывай дополнительные ID.\n` +
            `reason — короткое объяснение на русском, не более ${getMaxAiReasonWords()} слов. Ответ только валидный JSON, без Markdown и любого текста вне JSON. Если вход пуст, верни {\"decisions\":[],\"additionalResearch\":[]}.`;
    }

    if (mode === 'finalResearch') {
        return `${standardSystemPrompt}\n\nЭТО ФИНАЛЬНЫЙ ЭТАП ДОПОЛНИТЕЛЬНОГО ИССЛЕДОВАНИЯ. ` +
            `Оцени только объявления, переданные в этом запросе. Для каждого объявления могут быть приложены несколько фотографий; анализируй все приложенные изображения именно этого ID вместе с названием, описанием, ценой, категорией, локацией и attributes. ` +
            `Особое внимание уделяй маркировкам, модели, наклейкам, надписям, разъёмам, комплектности, следам повреждений и другим мелким визуальным деталям. Не утверждай, что увидел маркировку, если она нечитаема. ` +
            `Фотографии являются дополнительным источником фактов: не выдумывай невидимые характеристики и не считай отсутствие фотографии доказательством неисправности или несоответствия. Если изображения не приложены или часть из них не удалось загрузить, опирайся на реально доступные данные и не утверждай, что видел недоступные фотографии. ` +
            `Верни окончательное решение для каждого входного ID строго в формате decisions с двумя полями решения: keep и reason. ` +
            `Не возвращай additionalResearch и не запрашивай повторное исследование ни при каких обстоятельствах: это последний этап.`;
    }

    return standardSystemPrompt;
};

const getGeminiRequestTimeoutMs = () => getRuntimeNumber('geminiRequestTimeoutMs');
const getGeminiPhotoRequestTimeoutMs = () => getRuntimeNumber('geminiPhotoRequestTimeoutMs');
const getMaxAiResearchAdsPerRequest = () => getRuntimeNumber('maxAiResearchAdsPerRequest');
const getMaxAiSourceImageBytes = () => runtimeMb('maxAiSourceImageMb');
const getMaxAiSourceBytesPerAd = () => runtimeMb('maxAiSourceBytesPerAdMb');
// Inline image data is base64-expanded by about 33%; keep a safety margin under the provider request cap.
const getMaxAiInlineImageBytesPerRequest = () => runtimeMb('maxAiInlineImageBytesPerRequestMb');
const getMaxAiImageDimension = () => getRuntimeNumber('maxAiImageDimension');
const getAiImageDownloadTimeoutMs = () => getRuntimeNumber('aiImageDownloadTimeoutMs');

let sharpForAiPhotos;
const getSharpForAiPhotos = () => {
    if (!sharpForAiPhotos) sharpForAiPhotos = require('sharp');
    return sharpForAiPhotos;
};

const isAllowedAiPhotoUrl = value => {
    if (typeof value !== 'string' || !value.trim()) return null;

    try {
        const url = new URL(value.trim());
        const configuredEndpoint = new URL(IMAGE_ENDPOINT);

        // Разрешаем только тот же хост изображений, который использует парсер Kufar.
        if (url.origin !== configuredEndpoint.origin) return null;
        if (url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return null;
        url.hash = '';

        if (EMPTY_IMAGE_URL) {
            try {
                const placeholder = new URL(EMPTY_IMAGE_URL);
                placeholder.hash = '';
                if (url.href === placeholder.href) return null;
            } catch (_) {
                // Некорректный URL заглушки не должен блокировать валидное фото.
            }
        }

        return url.href;
    } catch (_) {
        return null;
    }
};

const selectEvenlySpacedAiPhotos = (urls, limit = getRuntimeNumber('maxAiPhotoCount')) => {
    if (urls.length <= limit) return urls;
    if (limit <= 1) return [urls[0]];

    const selected = [];
    for (let i = 0; i < limit; i++) {
        const index = Math.round(i * (urls.length - 1) / (limit - 1));
        selected.push(urls[index]);
    }
    return [...new Set(selected)];
};

const getAiPhotoUrls = ad => {
    const sourceImages = Array.isArray(ad && ad.img) ? ad.img : [];
    const urls = [];
    const seen = new Set();

    for (const image of sourceImages) {
        const url = isAllowedAiPhotoUrl(image && image.media);
        if (url && !seen.has(url)) {
            urls.push(url);
            seen.add(url);
        }
    }

    return selectEvenlySpacedAiPhotos(urls);
};

const downloadAiPhotoBuffer = async photoUrl => {
    let currentUrl = isAllowedAiPhotoUrl(photoUrl);
    if (!currentUrl) throw new Error('URL фотографии не входит в разрешённый домен Kufar');

    for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), getAiImageDownloadTimeoutMs());

        try {
            const response = await fetch(currentUrl, {
                method: 'GET',
                redirect: 'manual',
                headers: { Accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8' },
                signal: controller.signal
            });

            if ([HTTP_STATUS.MOVED_PERMANENTLY, HTTP_STATUS.FOUND, HTTP_STATUS.SEE_OTHER, HTTP_STATUS.TEMPORARY_REDIRECT, HTTP_STATUS.PERMANENT_REDIRECT].includes(response.status)) {
                const location = response.headers.get('location');
                if (response.body) await response.body.cancel().catch(() => {});
                if (!location || redirectCount >= getRuntimeNumber('aiPhotoMaxRedirects')) throw new Error('слишком много перенаправлений при загрузке фото');
                const nextUrl = isAllowedAiPhotoUrl(new URL(location, currentUrl).href);
                if (!nextUrl) throw new Error('перенаправление фото ведёт за пределы разрешённого домена Kufar');
                currentUrl = nextUrl;
                continue;
            }

            if (!response.ok) throw new Error(`сервер фотографий вернул HTTP ${response.status}`);

            const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
            if (contentType && !contentType.startsWith('image/')) {
                throw new Error(`сервер вернул не изображение (${contentType})`);
            }

            const contentLength = Number(response.headers.get('content-length') || 0);
            if (contentLength > getMaxAiSourceImageBytes()) {
                if (response.body) await response.body.cancel().catch(() => {});
                throw new Error(`исходное фото больше ${Math.round(getMaxAiSourceImageBytes() / FILE_SIZE_UNITS.BYTES_PER_MEGABYTE)} МБ`);
            }

            if (!response.body || typeof response.body.getReader !== 'function') {
                const buffer = Buffer.from(await response.arrayBuffer());
                if (buffer.length > getMaxAiSourceImageBytes()) throw new Error('исходное фото превышает лимит размера');
                if (!buffer.length) throw new Error('получено пустое изображение');
                return buffer;
            }

            const reader = response.body.getReader();
            const chunks = [];
            let totalBytes = 0;

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    totalBytes += value.byteLength;
                    if (totalBytes > getMaxAiSourceImageBytes()) {
                        await reader.cancel().catch(() => {});
                        throw new Error('исходное фото превышает лимит размера');
                    }
                    chunks.push(Buffer.from(value));
                }
            } finally {
                reader.releaseLock();
            }

            if (!totalBytes) throw new Error('получено пустое изображение');
            return Buffer.concat(chunks, totalBytes);
        } catch (error) {
            if (error && error.name === 'AbortError') {
                throw new Error(`тайм-аут загрузки фото (${getAiImageDownloadTimeoutMs() / TIME_UNITS.MILLISECONDS_PER_SECOND} сек.)`);
            }
            throw error;
        } finally {
            clearTimeout(timeout);
        }
    }

    throw new Error('не удалось загрузить фото');
};

const processAiPhotoBuffer = async (sourceBuffer, maxDimension = getMaxAiImageDimension(), forceReencode = false) => {
    const sharp = getSharpForAiPhotos();
    const pipeline = sharp(sourceBuffer, { failOn: 'none', limitInputPixels: getRuntimeNumber('maxSharpInputPixels') });
    const metadata = await pipeline.metadata();

    if (!metadata.width || !metadata.height || !metadata.format) {
        throw new Error('не удалось определить формат или размеры фотографии');
    }

    const mimeByFormat = {
        jpeg: 'image/jpeg',
        jpg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp'
    };
    const originalMimeType = mimeByFormat[metadata.format];
    const needsResize = Math.max(metadata.width, metadata.height) > maxDimension;
    const needsRotate = metadata.orientation && metadata.orientation !== 1;
    const canKeepOriginal = !forceReencode && !needsResize && !needsRotate && Boolean(originalMimeType);

    if (canKeepOriginal) {
        return {
            buffer: sourceBuffer,
            mimeType: originalMimeType,
            width: metadata.width,
            height: metadata.height
        };
    }

    const result = await sharp(sourceBuffer, { failOn: 'none', limitInputPixels: getRuntimeNumber('maxSharpInputPixels') })
        .rotate()
        .resize({
            width: maxDimension,
            height: maxDimension,
            fit: 'inside',
            withoutEnlargement: true
        })
        .jpeg({ quality: getRuntimeNumber('aiPhotoJpegQuality'), chromaSubsampling: '4:2:0' })
        .toBuffer({ resolveWithObject: true });

    return {
        buffer: result.data,
        mimeType: 'image/jpeg',
        width: result.info.width,
        height: result.info.height
    };
};

const prepareAiPhotosForAd = async (ad, adId) => {
    const photoUrls = getAiPhotoUrls(ad);
    if (!photoUrls.length) return { photos: [], requestedCount: 0 };

    try {
        getSharpForAiPhotos();
    } catch (error) {
        console.error('Не установлен пакет sharp: для проверки фото выполните npm install sharp. Текстовая дополнительная проверка продолжится без изображений.');
        return { photos: [], requestedCount: photoUrls.length };
    }

    const sourcePhotos = [];
    let totalSourceBytes = 0;

    for (const photoUrl of photoUrls) {
        if (totalSourceBytes >= getMaxAiSourceBytesPerAd()) {
            console.warn(`AI фото ${adId}: достигнут лимит общего объёма исходных фото; оставшиеся фото пропущены.`);
            break;
        }

        try {
            const buffer = await downloadAiPhotoBuffer(photoUrl);
            if (totalSourceBytes + buffer.length > getMaxAiSourceBytesPerAd()) {
                console.warn(`AI фото ${adId}: одно из фото пропущено из-за лимита общего объёма исходных фото.`);
                continue;
            }
            totalSourceBytes += buffer.length;
            sourcePhotos.push({ buffer, url: photoUrl });
        } catch (error) {
            console.warn(`AI фото ${adId}: не удалось загрузить фото: ${error.message}`);
        }
    }

    if (!sourcePhotos.length) {
        return { photos: [], requestedCount: photoUrls.length };
    }

    // Уровни уменьшения формируются относительно настраиваемого максимального размера.
    // Параметр качества JPEG также изменяется через админ-панель.
    const maxDimension = getMaxAiImageDimension();
    const resizeLevels = getRuntimeNumber('aiPhotoResizeLevels');
    const maxDimensions = Array.from({ length: resizeLevels }, (_, index) => Math.max(
        getRuntimeNumber('aiPhotoResizeMinimumDimensionPx'),
        Math.round(maxDimension * (1 - index * getRuntimeNumber('aiPhotoResizeStepFactor')))
    )).filter((value, index, list) => index === 0 || value < list[index - 1]);
    let processedPhotos = [];

    for (let i = 0; i < maxDimensions.length; i++) {
        processedPhotos = [];
        for (const sourcePhoto of sourcePhotos) {
            try {
                processedPhotos.push(await processAiPhotoBuffer(
                    sourcePhoto.buffer,
                    maxDimensions[i],
                    i > 0
                ));
            } catch (error) {
                console.warn(`AI фото ${adId}: не удалось подготовить изображение: ${error.message}`);
            }
        }

        const totalBytes = processedPhotos.reduce((sum, photo) => sum + photo.buffer.length, 0);
        if (totalBytes <= getMaxAiInlineImageBytesPerRequest() || i === maxDimensions.length - 1) break;
    }

    let totalBytes = processedPhotos.reduce((sum, photo) => sum + photo.buffer.length, 0);
    while (totalBytes > getMaxAiInlineImageBytesPerRequest() && processedPhotos.length > 1) {
        // Крайний случай: оставляем фото равномерно по галерее, сохраняя разные ракурсы.
        const reduced = selectEvenlySpacedAiPhotos(processedPhotos, Math.max(1, processedPhotos.length - 1));
        processedPhotos = reduced;
        totalBytes = processedPhotos.reduce((sum, photo) => sum + photo.buffer.length, 0);
    }

    if (totalBytes > getMaxAiInlineImageBytesPerRequest()) {
        console.warn(`AI фото ${adId}: даже одно изображение слишком велико для безопасного inline-запроса; изображение пропущено.`);
        return { photos: [], requestedCount: photoUrls.length };
    }

    console.log(`AI фото ${adId}: подготовлено ${processedPhotos.length}/${photoUrls.length}, общий размер ${(totalBytes / FILE_SIZE_UNITS.BYTES_PER_MEGABYTE).toFixed(2)} МБ, quality=100`);
    return { photos: processedPhotos, requestedCount: photoUrls.length };
};

const buildGeminiUserParts = (ads, options = {}) => {
    const parts = [{ text: `ОБЪЯВЛЕНИЯ ДЛЯ АНАЛИЗА (JSON):\n${JSON.stringify(ads)}` }];
    const photosByAd = options.photosByAd && typeof options.photosByAd === 'object'
        ? options.photosByAd
        : {};
    const requestedPhotoCounts = options.requestedPhotoCounts && typeof options.requestedPhotoCounts === 'object'
        ? options.requestedPhotoCounts
        : {};
    const unavailableImageIds = options.unavailableImageIds instanceof Set
        ? options.unavailableImageIds
        : new Set();

    for (const ad of ads) {
        const photos = Array.isArray(photosByAd[ad.id]) ? photosByAd[ad.id] : [];
        if (photos.length) {
            parts.push({
                text: `ФОТОГРАФИИ ОБЪЯВЛЕНИЯ ${ad.id}: загружено ${photos.length} из ${requestedPhotoCounts[ad.id] || photos.length} выбранных фотографий. Анализируй каждое изображение вместе с остальными и сопоставляй детали только с этим объявлением.`
            });

            photos.forEach((photo, index) => {
                parts.push({ text: `Фотография ${index + 1} из ${photos.length} для объявления ${ad.id}. Проверь видимые маркировки, модель, наклейки, надписи, состояние и комплектность.` });
                parts.push({
                    inlineData: {
                        mimeType: photo.mimeType,
                        data: photo.buffer.toString('base64')
                    },
                    // Более высокая детализация полезна для чтения мелких маркировок.
                    mediaResolution: { level: 'media_resolution_high' }
                });
            });
        } else if (unavailableImageIds.has(ad.id)) {
            parts.push({
                text: `Фотографии объявления ${ad.id} не удалось загрузить или подготовить. Оцени объявление по доступным текстовым данным и не утверждай, что видел изображения.`
            });
        }
    }

    return parts;
};

const createGeminiInvalidResponseError = ({
    message,
    answer = '',
    model,
    finishReason,
    blockReason
}) => {
    const diagnostics = [
        message,
        `Модель: ${model || 'не указана'}`,
        `finishReason: ${finishReason || 'не указан'}`
    ];

    if (blockReason) diagnostics.push(`promptFeedback.blockReason: ${blockReason}`);
    if (answer) diagnostics.push(`Полный ответ Gemini:\n${answer}`);

    const error = new Error(diagnostics.join('\n'));
    error.isInvalidResponse = true;
    error.finishReason = finishReason || null;
    error.model = model || null;
    error.responseText = answer || '';
    error.promptBlockReason = blockReason || null;
    return error;
};

const normalizeGeminiResponse = (parsed, ads, options, responseMeta) => {
    const invalid = message => {
        throw createGeminiInvalidResponseError({
            message,
            answer: responseMeta.answer,
            model: responseMeta.model,
            finishReason: responseMeta.finishReason,
            blockReason: responseMeta.blockReason
        });
    };

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.decisions)) {
        invalid('Gemini вернул некорректный JSON: отсутствует массив decisions.');
    }

    const inputIds = ads.map(ad => ad && ad.id).filter(id => typeof id === 'string');
    const validInputIds = new Set(inputIds);
    const decisionIds = new Set();
    const normalizedDecisions = [];

    for (const decision of parsed.decisions) {
        if (!decision || typeof decision !== 'object' ||
            typeof decision.id !== 'string' ||
            typeof decision.keep !== 'boolean' ||
            typeof decision.reason !== 'string') {
            invalid('Gemini вернул решение с некорректными или отсутствующими полями id, keep или reason.');
        }

        if (!validInputIds.has(decision.id)) {
            invalid(`Gemini вернул неизвестный ID: ${decision.id}.`);
        }

        if (decisionIds.has(decision.id)) {
            invalid(`Gemini вернул повторное решение для ID ${decision.id}.`);
        }

        decisionIds.add(decision.id);
        normalizedDecisions.push({
            id: decision.id,
            keep: decision.keep,
            reason: limitAiReasonWords(decision.reason) || 'Gemini не указал причину решения'
        });
    }

    if (options.mode === 'triage') {
        if (!Array.isArray(parsed.additionalResearch)) {
            invalid('В JSON первого этапа отсутствует массив additionalResearch.');
        }

        const researchIds = new Set();
        for (const id of parsed.additionalResearch) {
            if (typeof id !== 'string' || !validInputIds.has(id)) {
                invalid(`Gemini вернул некорректный или неизвестный ID в additionalResearch: ${String(id)}.`);
            }
            if (researchIds.has(id)) {
                invalid(`Gemini повторно указал ID ${id} в additionalResearch.`);
            }
            if (decisionIds.has(id)) {
                invalid(`Gemini одновременно поместил ID ${id} в decisions и additionalResearch.`);
            }
            researchIds.add(id);
        }

        const missingIds = inputIds.filter(id => !decisionIds.has(id) && !researchIds.has(id));
        if (missingIds.length) {
            invalid(`Gemini не распределил все входные объявления. Отсутствуют ID: ${missingIds.join(', ')}.`);
        }

        return {
            decisions: normalizedDecisions,
            additionalResearch: [...researchIds]
        };
    }

    const missingIds = inputIds.filter(id => !decisionIds.has(id));
    if (missingIds.length) {
        invalid(`Gemini вернул не все решения. Отсутствуют ID: ${missingIds.join(', ')}.`);
    }

    return normalizedDecisions;
};

const callGemini = async (apiKey, prompt, ads, model = GEMINI_MODELS[0], options = {}) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const controller = new AbortController();
    const timeoutMs = options.hasInlineImages
        ? getGeminiPhotoRequestTimeoutMs()
        : getGeminiRequestTimeoutMs();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const systemPrompt = buildGeminiSystemPrompt(prompt, options.mode);

    let firstTime = new Date().getTime();

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
            },
            signal: controller.signal,
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{ text: systemPrompt }]
                },
                contents: [{
                    role: 'user',
                    parts: buildGeminiUserParts(ads, options)
                }],
                                generationConfig: {
                    responseMimeType: 'application/json',
                    thinkingConfig: {
                        thinkingLevel: 'high'
                    }
                }
            })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const detail = data.error && data.error.message
                ? data.error.message
                : `HTTP ${response.status}`;

            const error = new Error(`Gemini API ${response.status}: ${detail}`);
            error.status = response.status;
            error.geminiCode = data.error ? (data.error.status || data.error.code || '') : '';
            error.model = model;

            throw error;
        }

        const candidate = data.candidates && data.candidates[0];
        const finishReason = candidate && candidate.finishReason
            ? candidate.finishReason
            : 'не указан';
        const blockReason = data.promptFeedback && data.promptFeedback.blockReason
            ? data.promptFeedback.blockReason
            : null;

        const answer = candidate && candidate.content && candidate.content.parts
            ? candidate.content.parts.map(part => part.text || '').join('').trim()
            : '';

        if (!answer) {
            const error = createGeminiInvalidResponseError({
                message: 'Gemini вернул пустой ответ.',
                model,
                finishReason,
                blockReason
            });
            // MAX_TOKENS может оставить ответ пустым или незавершённым — пробуем следующую модель.
            if (finishReason === 'MAX_TOKENS') error.isInvalidResponse = true;
            else error.isInvalidResponse = false;
            throw error;
        }

        let parsed;
        try {
            parsed = JSON.parse(answer);
        } catch (parseError) {
            throw createGeminiInvalidResponseError({
                message: `Gemini вернул некорректный JSON (${parseError.message}).`,
                answer,
                model,
                finishReason,
                blockReason
            });
        }

        return normalizeGeminiResponse(parsed, ads, options, {
            answer,
            model,
            finishReason,
            blockReason
        });
    } catch (error) {
        if (error.name === 'AbortError') {
            const timeoutError = new Error(`Тайм-аут Gemini: модель ${model} не ответила за ${Math.round(timeoutMs / TIME_UNITS.MILLISECONDS_PER_SECOND)} секунд`);
            timeoutError.isTimeout = true;
            timeoutError.timeoutMs = timeoutMs;
            timeoutError.model = model;
            throw timeoutError;
        }

        throw error;
    } finally {
        clearTimeout(timeout);
        console.log(`время выполнения запроса к Gemini - ${executionTime(firstTime)} количество ${ads.length} модель ${model}`);
    }
};

const isGeminiQuotaError = error => {
    const status = Number(error.status);
    const errorText = `${error.geminiCode || ''} ${error.message || error}`;

    return status === HTTP_STATUS.TOO_MANY_REQUESTS || /RESOURCE_EXHAUSTED|quota[_\s-]?exceeded|rate[_\s-]?limit|too many requests/i.test(errorText);
};

// Ошибки квоты обрабатываются отдельно (сменой токена). Временная недоступность,
// перегрузка, внутренние ошибки сервера, тайм-ауты и некорректные ответы требуют смены модели.
const isGeminiModelRetryError = error => {
    if (Boolean(error && (error.isTimeout || error.isInvalidResponse))) return true;
    if (error && error.finishReason === 'MAX_TOKENS') return true;
    if (isGeminiQuotaError(error)) return false;

    const status = Number(error && error.status);
    const errorText = `${error && error.geminiCode || ''} ${error && error.message || error || ''} ${error && error.cause && error.cause.message || ''}`;
    const networkCode = String(error && (error.code || (error.cause && error.cause.code)) || '');

    return [HTTP_STATUS.REQUEST_TIMEOUT, HTTP_STATUS.INTERNAL_SERVER_ERROR, HTTP_STATUS.BAD_GATEWAY, HTTP_STATUS.SERVICE_UNAVAILABLE, HTTP_STATUS.GATEWAY_TIMEOUT].includes(status) ||
        /\b(UNAVAILABLE|INTERNAL|DEADLINE_EXCEEDED|overload(?:ed|ing)?|temporarily unavailable|internal error|backend error|server error|service unavailable)\b/i.test(errorText) ||
        /^(ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT|UND_ERR_HEADERS_TIMEOUT)$/.test(networkCode);
};

const getGeminiModelErrorText = error => {
    if (error && error.isTimeout) return `тайм-аут ${Math.round((error.timeoutMs || getGeminiRequestTimeoutMs()) / TIME_UNITS.MILLISECONDS_PER_SECOND)} секунд`;
    if ([HTTP_STATUS.INTERNAL_SERVER_ERROR, HTTP_STATUS.BAD_GATEWAY, HTTP_STATUS.SERVICE_UNAVAILABLE, HTTP_STATUS.GATEWAY_TIMEOUT].includes(Number(error && error.status))) {
        return `HTTP ${Number(error.status)} — внутренняя ошибка или временная перегрузка Gemini`;
    }
    return String(error && (error.message || error) || error).replace(/\s+/g, ' ');
};


const callGeminiWithFallback = async ({
    apiKeys,
    objectLink,
    chatId,
    prompt,
    ads,
    options,
    startModelIndex,
    startKeyIndex,
    stageLabel = 'Gemini'
}) => {
    const modelErrors = [];
    const quotaErrors = [];
    let lastError = null;

    for (let modelAttempt = 0; modelAttempt < GEMINI_MODELS.length; modelAttempt++) {
        const modelIndex = (startModelIndex + modelAttempt) % GEMINI_MODELS.length;
        const model = GEMINI_MODELS[modelIndex];
        let moveToNextModel = false;

        for (let keyAttempt = 0; keyAttempt < apiKeys.length; keyAttempt++) {
            const keyIndex = (startKeyIndex + keyAttempt) % apiKeys.length;

            try {
                const response = await callGemini(apiKeys[keyIndex], prompt, ads, model, options);

                objectLink.aiCurrentKeyIndex = keyIndex;
                objectLink.aiCurrentModelIndex = modelIndex;
                writeUpdatesToFile(objectLink, chatId);

                if (modelErrors.length || quotaErrors.length) {
                    const previousErrors = [
                        ...modelErrors.map(item => `${item.model}: ${getGeminiModelErrorText(item.error)}`),
                        ...quotaErrors.slice(0, getRuntimeNumber('maxAiFallbackErrorsInNotice')).map(item => `${item.model}, токен ${item.keyIndex + 1}: ${getGeminiModelErrorText(item.error)}`)
                    ].join('\n');

                    console.log(`${stageLabel}: восстановлена работа после повторных попыток; модель ${model}, токен ${keyIndex + 1}/${apiKeys.length}.`);
                    details.recordNotice(chatId, {
                        code: 'AI_MODEL_FALLBACK',
                        title: 'Gemini успешно обошёл ошибку дополнительного исследования',
                        message: `${stageLabel} успешно завершено после повторных попыток.\n\nМодель: ${model}\nТокен: ${keyIndex + 1}/${apiKeys.length}\n\nПредыдущие ошибки:\n${previousErrors}`,
                        model,
                        metadata: {
                            stage: stageLabel,
                            attemptedModelErrors: modelErrors.length,
                            attemptedQuotaErrors: quotaErrors.length,
                            successfulKeyIndex: keyIndex,
                            successfulModelIndex: modelIndex
                        }
                    });
                }

                return { response, model, modelIndex, keyIndex };
            } catch (error) {
                lastError = error;

                if (isGeminiModelRetryError(error)) {
                    modelErrors.push({ model, error });
                    console.error(`${stageLabel}: модель ${model} недоступна (${getGeminiModelErrorText(error)}). Переключаюсь на следующую модель.`);
                    moveToNextModel = true;
                    break;
                }

                if (isGeminiQuotaError(error)) {
                    quotaErrors.push({ model, keyIndex, error });
                    objectLink.aiCurrentKeyIndex = (keyIndex + 1) % apiKeys.length;
                    writeUpdatesToFile(objectLink, chatId);
                    console.error(`${stageLabel}: квота/лимит для модели ${model}, токен ${keyIndex + 1}/${apiKeys.length}. Пробую следующий токен.`);
                    continue;
                }

                throw error;
            }
        }

        // После ошибки модели не тратим остальные токены на заведомо недоступную модель.
        if (moveToNextModel) continue;
    }

    const triedErrors = [
        ...modelErrors.map(item => `${item.model}: ${getGeminiModelErrorText(item.error)}`),
        ...quotaErrors.map(item => `${item.model}, токен ${item.keyIndex + 1}: ${getGeminiModelErrorText(item.error)}`)
    ];
    const failure = new Error(
        `${stageLabel}: после перебора ${GEMINI_MODELS.length} моделей и ${apiKeys.length} токенов не удалось получить ответ. ` +
        `Последняя ошибка: ${getGeminiModelErrorText(lastError || new Error('неизвестная ошибка'))}. ` +
        `Попытки: ${triedErrors.slice(0, getRuntimeNumber('maxAiErrorAttemptsInException')).join(' | ')}`
    );
    if (lastError) {
        failure.status = lastError.status;
        failure.geminiCode = lastError.geminiCode;
        failure.code = lastError.code;
        failure.isTimeout = lastError.isTimeout;
        failure.timeoutMs = lastError.timeoutMs;
        failure.model = lastError.model;
        failure.finishReason = lastError.finishReason;
        failure.responseText = lastError.responseText;
        failure.promptBlockReason = lastError.promptBlockReason;
    }
    failure.fallbackExhausted = true;
    failure.modelErrors = modelErrors.length;
    failure.quotaErrors = quotaErrors.length;
    throw failure;
};

const testGeminiApiKey = async apiKey => {
    let lastError;

    for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const model = GEMINI_MODELS[i];

        try {
            await callGemini(
                apiKey,
                'Это проверка доступности API. Верни пустой массив решений в обязательном JSON-формате.',
                [],
                model,
                { timeoutMs: getRuntimeNumber('aiApiKeyTestTimeoutMs') }
            );

            return true;
        } catch (error) {
            lastError = error;

            if (!isGeminiModelRetryError(error) && !isGeminiQuotaError(error)) throw error;

            console.log(`Тест Gemini: модель ${model} не ответила (${getGeminiModelErrorText(error)}). Пробую следующую.`);
        }
    }

    throw lastError || new Error('Не удалось проверить доступность моделей Gemini');
};

const markAdsWithAiError = (ads, errorText, errorInfo = {}) => ads.map(ad => ({
    ...ad,
    aiMark: '⚠️',
    aiReason: errorText,
    aiError: true,
    aiErrorCode: errorInfo.code || details.classifyError(errorInfo.error || errorText)
}));

const filterAdsWithAi = async (objectLink, ads, chatId) => {
    const apiKeys = getAiApiKeys(objectLink);

    if (!apiKeys.length || !objectLink.aiFilterEnabled || !ads.length || (adminServer && !adminServer.getPermissions(chatId).aiAllowed)) return ads;

    const usePhotoResearch = getAiPhotoCheckEnabled(objectLink);
    const aiAds = ads.map((ad, index) => ({
        id: `ID_${index + 1}`,
        title: String(ad.title || ''),
        description: String(ad.description || ''),
        priceByn: ad.priceByn,
        category: String(ad.categoryTxt || ''),
        region: String(ad.stateTxt || ''),
        city: String(ad.townTxt || ''),
        attributes: Array.isArray(ad.attributes) ? ad.attributes : [],
        link: String(ad.link || '')
    }));

    const originalAdById = new Map(aiAds.map((item, index) => [item.id, ads[index]]));

    let startKeyIndex = Number.isInteger(objectLink.aiCurrentKeyIndex) ? objectLink.aiCurrentKeyIndex : 0;
    startKeyIndex = ((startKeyIndex % apiKeys.length) + apiKeys.length) % apiKeys.length;

    let startModelIndex = Number.isInteger(objectLink.aiCurrentModelIndex) ? objectLink.aiCurrentModelIndex : 0;
    startModelIndex = ((startModelIndex % GEMINI_MODELS.length) + GEMINI_MODELS.length) % GEMINI_MODELS.length;

    const quotaErrors = [];
    const modelErrors = [];

    for (let modelAttempt = 0; modelAttempt < GEMINI_MODELS.length; modelAttempt++) {
        const modelIndex = (startModelIndex + modelAttempt) % GEMINI_MODELS.length;
        const model = GEMINI_MODELS[modelIndex];
        let retryNextModel = false;

        for (let keyAttempt = 0; keyAttempt < apiKeys.length; keyAttempt++) {
            const keyIndex = (startKeyIndex + keyAttempt) % apiKeys.length;

            try {
                // Когда настройка выключена, выполняется старый одиночный запрос без фото и без дополнительного исследования.
                const firstResponse = await callGemini(
                    apiKeys[keyIndex],
                    getAiPrompt(objectLink),
                    aiAds,
                    model,
                    { mode: usePhotoResearch ? 'triage' : 'standard' }
                );

                const firstDecisions = usePhotoResearch ? firstResponse.decisions : firstResponse;
                const researchIds = usePhotoResearch
                    ? [...new Set(firstResponse.additionalResearch)].filter(id => originalAdById.has(id))
                    : [];
                const researchIdSet = new Set(researchIds);
                const finalDecisionsById = new Map(
                    firstDecisions
                        .filter(decision => !researchIdSet.has(decision.id))
                        .map(decision => [decision.id, decision])
                );
                const researchErrorsById = new Map();
                const researchModelById = new Map();
                const researchPhotoAnalyzedById = new Set();

                objectLink.aiCurrentKeyIndex = keyIndex;
                objectLink.aiCurrentModelIndex = modelIndex;
                writeUpdatesToFile(objectLink, chatId);

                if (modelErrors.length > 0 || quotaErrors.length > 0) {
                    const recoveredFrom = [
                        ...modelErrors.map(item => `${item.model}: ${getGeminiModelErrorText(item.error)}`),
                        ...quotaErrors.slice(0, getRuntimeNumber('maxAiFallbackErrorsInNotice')).map(item => `${item.model}, токен ${item.keyIndex + 1}: ${getGeminiModelErrorText(item.error)}`)
                    ].join('\n') || 'Gemini выполнил повторную попытку.';

                    details.recordNotice(chatId, {
                        code: 'AI_MODEL_FALLBACK',
                        title: 'Gemini успешно обошёл ошибку',
                        message: `После повторных попыток объявления обработаны успешно.\n\nНовая модель: ${model}\n\nПредыдущие ошибки:\n${recoveredFrom}`,
                        model,
                        metadata: {
                            attemptedModelErrors: modelErrors.length,
                            attemptedQuotaErrors: quotaErrors.length,
                            previousModel: modelErrors[0] ? modelErrors[0].model : model
                        }
                    });
                }

                // Второй этап запускается только по ID из additionalResearch и максимум один раз для каждого объявления.
                // Одно объявление на вызов позволяет передать до 8 фотографий, не превышая лимит размера inline-запроса.
                for (let offset = 0; offset < researchIds.length; offset += getMaxAiResearchAdsPerRequest()) {
                    const researchChunk = aiAds.filter(item =>
                        researchIds.slice(offset, offset + getMaxAiResearchAdsPerRequest()).includes(item.id)
                    );
                    if (!researchChunk.length) continue;

                    const photosByAd = {};
                    const requestedPhotoCounts = {};
                    const unavailableImageIds = new Set();

                    if (usePhotoResearch) {
                        for (const item of researchChunk) {
                            const photoResult = await prepareAiPhotosForAd(originalAdById.get(item.id), item.id);
                            photosByAd[item.id] = photoResult.photos.map(photo => ({
                                buffer: photo.buffer,
                                mimeType: photo.mimeType
                            }));
                            requestedPhotoCounts[item.id] = photoResult.requestedCount;
                            if (!photoResult.photos.length) unavailableImageIds.add(item.id);
                        }
                    }

                    const hasInlineImages = Object.values(photosByAd).some(photos => photos.length > 0);
                    let researchModel = model;

                    try {
                        const researchResult = await callGeminiWithFallback({
                            apiKeys,
                            objectLink,
                            chatId,
                            prompt: getAiPrompt(objectLink),
                            ads: researchChunk,
                            options: { mode: 'finalResearch', photosByAd, requestedPhotoCounts, unavailableImageIds, hasInlineImages },
                            startModelIndex: modelIndex,
                            startKeyIndex: keyIndex,
                            stageLabel: 'Дополнительное исследование'
                        });
                        for (const key of Object.keys(photosByAd)) photosByAd[key] = null;
                        researchModel = researchResult.model;
                        const finalResearchDecisions = researchResult.response;
                        const allowedResearchIds = new Set(researchChunk.map(item => item.id));
                        for (const decision of finalResearchDecisions) {
                            if (allowedResearchIds.has(decision.id)) {
                                finalDecisionsById.set(decision.id, decision);
                                researchModelById.set(decision.id, researchModel);
                                if (Array.isArray(photosByAd[decision.id]) && photosByAd[decision.id].length > 0) {
                                    researchPhotoAnalyzedById.add(decision.id);
                                }
                            }
                        }

                        for (const item of researchChunk) {
                            if (!finalDecisionsById.has(item.id)) {
                                researchErrorsById.set(item.id, {
                                    message: 'Gemini не вернул финальное решение после дополнительного исследования',
                                    code: 'AI_MISSING_DECISION',
                                    model: researchModel
                                });
                            }
                        }
                    } catch (researchError) {
                        const message = `Ошибка дополнительного исследования: ${String(researchError.message || researchError).replace(/\s+/g, ' ')}`;
                        console.error(`Ошибка дополнительного исследования Gemini (${researchModel}, токен ${keyIndex + 1}):`, researchError.message);
                        for (const item of researchChunk) {
                            researchErrorsById.set(item.id, {
                                message,
                                code: details.classifyError(researchError),
                                error: researchError,
                                model: researchError.model || researchModel
                            });
                        }
                    }
                }

                return ads.map((ad, index) => {
                    const id = `ID_${index + 1}`;
                    const decision = finalDecisionsById.get(id);
                    const researchError = researchErrorsById.get(id);

                    if (researchError) {
                        return {
                            ...ad,
                            aiMark: '⚠️',
                            aiReason: researchError.message,
                            aiError: true,
                            aiErrorCode: researchError.code,
                            aiKeep: null,
                            aiPhotoAnalyzed: false,
                            aiModel: researchError.model || model
                        };
                    }

                    return {
                        ...ad,
                        aiMark: decision ? (decision.keep ? '✅' : '❌') : '⚠️',
                        aiReason: decision
                            ? decision.reason
                            : 'Gemini не вернул решение для этого объявления',
                        aiError: !decision,
                        aiErrorCode: decision ? '' : 'AI_MISSING_DECISION',
                        aiKeep: decision ? decision.keep : null,
                        aiPhotoAnalyzed: researchPhotoAnalyzedById.has(id),
                        aiModel: researchModelById.get(id) || model
                    };
                });
            } catch (error) {
                console.error(`Ошибка Gemini: модель ${model}, токен ${keyIndex + 1}/${apiKeys.length}:`, error.message);

                if (isGeminiModelRetryError(error)) {
                    modelErrors.push({ model, error });
                    retryNextModel = true;
                    break;
                }

                if (isGeminiQuotaError(error)) {
                    quotaErrors.push({ model, keyIndex, error });

                    objectLink.aiCurrentKeyIndex = (keyIndex + 1) % apiKeys.length;
                    writeUpdatesToFile(objectLink, chatId);

                    console.log(`Лимит Gemini: модель ${model}, токен ${keyIndex + 1}/${apiKeys.length}. Переключаюсь на следующий токен.`);
                    continue;
                }

                return markAdsWithAiError(
                    ads,
                    `Не удалось получить решение Gemini: ${String(error.message || error).replace(/\s+/g, ' ')}`,
                    { code: details.classifyError(error), error }
                );
            }
        }

        if (retryNextModel) {
            console.log(`Переключаюсь с модели ${model} на следующую модель Gemini.`);
            continue;
        }
    }

    if (quotaErrors.length === GEMINI_MODELS.length * apiKeys.length) {
        objectLink.aiFilterEnabled = false;
        objectLink.aiAutoDisabled = true;
        writeUpdatesToFile(objectLink, chatId);

        const errorText = `Все ${GEMINI_MODELS.length} моделей и все ${apiKeys.length} токенов Gemini получили ошибки лимита. AI-фильтр отключён автоматически. Включите его вручную через /ai после восстановления лимитов.`;

        details.recordNotice(chatId, {
            code: 'AI_AUTO_DISABLED',
            title: 'AI автоматически отключён из-за исчерпания квот',
            message: `Проверены ${GEMINI_MODELS.length} моделей и ${apiKeys.length} токенов; все попытки вернули ошибку лимита. Новые объявления будут проходить без AI-оценки, пока фильтр не будет включён вручную через /ai.\n\n${quotaErrors.slice(0, getRuntimeNumber('maxAiErrorAttemptsInException')).map(item => `${item.model}, токен ${item.keyIndex + 1}: ${getGeminiModelErrorText(item.error)}`).join('\n')}`,
            metadata: { modelsTried: GEMINI_MODELS.length, keysTried: apiKeys.length }
        });

        return markAdsWithAiError(ads, errorText, { code: 'AI_RATE_LIMIT' });
    }

    const triedModelsText = [
        ...modelErrors.map(item => `${item.model}: ${getGeminiModelErrorText(item.error)}`),
        ...quotaErrors.slice(0, getRuntimeNumber('maxAiFallbackErrorsInNotice')).map(item => `${item.model}, токен ${item.keyIndex + 1}: ${getGeminiModelErrorText(item.error)}`)
    ].join('\n') || 'Не удалось получить ответ от доступных моделей Gemini.';

    const finalErrorText = `Не удалось получить решение ни от одной модели Gemini.\n${triedModelsText}\nОбъявления отправлены без AI-оценки.`;

    details.recordNotice(chatId, {
        code: 'AI_RETRY_SUMMARY',
        title: 'Gemini не смог обработать пачку после повторных попыток',
        message: `${triedModelsText}\n\nВсе доступные попытки завершены. Объявления отправлены без AI-оценки; фильтр остаётся включённым и повторит попытку при следующей пачке.`,
        metadata: { modelErrors: modelErrors.length, quotaErrors: quotaErrors.length }
    });

    return markAdsWithAiError(ads, finalErrorText, { code: details.classifyError(finalErrorText) });
};

const sendAdminHelp = (chatId) => bot.sendMessage(chatId, '<b>Админ-команды</b>\n/admin — статистика\n/admin users — список пользователей\n/admin filters ID — фильтры пользователя по Telegram ID\n/admin add ID — добавить администратора\n/admin remove ID — удалить администратора', { parse_mode: 'HTML' });

bot.on('message', async (message) => {
    let chatId = message.chat.id;

    const messageText = message.text;

    if (messageText === "/start") {
        let user = findUserById(chatId);
        if (!user) {
            user = new personalOptions();
            const defaults = adminServer ? adminServer.getRuntimeConstants() : {};
            const permissions = adminServer ? adminServer.getPermissions(chatId) : { blocked: false, aiAllowed: true };
            user.aiSendRejected = Boolean(defaults.aiSendRejectedByDefault);
            user.aiShowExplanations = Boolean(defaults.aiShowExplanationsByDefault);
            user.aiPhotoCheckEnabled = false;
            user.aiContractPriceSoundEnabled = true;
            user.adminBlocked = Boolean(permissions.blocked);
            if (!permissions.aiAllowed) user.aiFilterEnabled = false;
            chatIDS.push(chatId);
            classesExemplars.push({ [chatId]: user });
        }
        user.profile = {
            username: String(message.from && message.from.username || ''),
            firstName: String(message.from && message.from.first_name || ''),
            lastName: String(message.from && message.from.last_name || ''),
            languageCode: String(message.from && message.from.language_code || '')
        };
        if (!user.createdAt) user.createdAt = new Date().toISOString();
        await writeUpdatesToFile(user, chatId);
        if (uiController) await uiController.startMain(chatId, user);
        else await bot.sendMessage(chatId, '<b>KUFAR NOTIFY</b>\nИнтерфейс запускается. Попробуйте ещё раз через несколько секунд.', { parse_mode: 'HTML' });
        return;
    }

    if (typeof messageText === 'string' && /^\/admin(?:@\w+)?(?:\s|$)/i.test(messageText)) {
        if (!adminIDS.has(Number(chatId))) {
            const requestText = messageText.replace(/^\/admin(?:@\w+)?/i, '').trim();
            if (!requestText) {
                await bot.sendMessage(chatId, 'Чтобы написать администратору, отправьте одним сообщением команду /admin и текст обращения.');
                return;
            }
            let contactUser = findUserById(chatId);
            if (!contactUser) {
                contactUser = new personalOptions();
                const defaults = adminServer ? adminServer.getRuntimeConstants() : {};
                contactUser.aiSendRejected = Boolean(defaults.aiSendRejectedByDefault);
                contactUser.aiShowExplanations = Boolean(defaults.aiShowExplanationsByDefault);
                contactUser.profile = {
                    username: String(message.from && message.from.username || ''),
                    firstName: String(message.from && message.from.first_name || ''),
                    lastName: String(message.from && message.from.last_name || ''),
                    languageCode: String(message.from && message.from.language_code || '')
                };
                contactUser.createdAt = new Date().toISOString();
                chatIDS.push(chatId);
                classesExemplars.push({ [chatId]: contactUser });
                await writeUpdatesToFile(contactUser, chatId);
            }
            await adminServer.recordIncomingMessage(chatId, message.from, requestText);
            await bot.sendMessage(chatId, '✅ Обращение отправлено администратору. Ответ придёт в этот чат.');
            return;
        }

        const parts = messageText.trim().split(/\s+/);
        const subcommand = parts[1] || "";

        if (!subcommand) {
            const active = classesExemplars.filter(item => Object.values(item)[0].statusText === "Мониторинг запущен").length;
            const totalFilters = classesExemplars.reduce((sum, item) => sum + Object.values(item)[0].filters.length, 0);
            const banned = classesExemplars.filter(item => Object.values(item)[0].ban).length;

            bot.sendMessage(chatId, `<b>Статистика бота</b>\nПользователей: ${chatIDS.length}\nМониторинг запущен: ${active}\nМониторинг остановлен: ${chatIDS.length - active}\nЗаблокировано: ${banned}\nВсего фильтров: ${totalFilters}\nАдминистраторов: ${adminIDS.size}\n\n/admin users\n/admin filters ID\n/admin add ID\n/admin remove ID`, { parse_mode: 'HTML' });

            return;
        }

        if (subcommand === "users") {
            const lines = classesExemplars.map((item, index) => {
                const id = Object.keys(item)[0];
                const user = item[id];

                return `${index + 1}. ID: <code>${id}</code> | фильтров: ${user.filters.length} | ${user.statusText}${user.ban ? ' | БАН' : ''}`;
            });

            const chunks = [];
            let chunk = '<b>Пользователи бота</b>\n';

            for (const line of lines) {
                if ((chunk + line + '\n').length > getRuntimeNumber('telegramTextChunkSize')) {
                    chunks.push(chunk);
                    chunk = '';
                }

                chunk += line + '\n';
            }

            if (chunk) chunks.push(chunk);
            if (!chunks.length) chunks.push('Пользователей пока нет.');

            chunks.forEach(part => bot.sendMessage(chatId, part, { parse_mode: 'HTML' }));

            return;
        }

        if (subcommand === "filters") {
            const targetId = parts[2];
            const user = targetId && findUserById(targetId);

            if (!user) {
                bot.sendMessage(chatId, 'Пользователь с таким Telegram ID не найден.');
                return;
            }

            const escapeHtml = value => String(value ?? '-').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

            let output = `<b>Фильтры пользователя ${escapeHtml(targetId)}</b>\n`;

            user.filters.forEach((filter, index) => {
                output += `\n<b>Фильтр ${index + 1}</b>\nЛокация: ${escapeHtml(filter.placeTxt)}\nКатегория: ${escapeHtml(filter.categoryTxt)}\nЦена: ${escapeHtml(filter.minPrice)}–${escapeHtml(filter.maxPrice)} BYN\nТеги: ${escapeHtml(filter.tags)}\nИсключения: ${escapeHtml(filter.excludeTags || '-')}\n`;
            });

            if (!user.filters.length) output += 'У пользователя нет фильтров.';

            bot.sendMessage(chatId, output.slice(0, getRuntimeNumber('telegramTextChunkSize')), { parse_mode: 'HTML' });

            return;
        }

        if (subcommand === "add" || subcommand === "remove") {
            if (chatId !== OWNER_ID) {
                bot.sendMessage(chatId, 'Добавлять и удалять администраторов может только главный администратор.');
                return;
            }

            const targetId = Number(parts[2]);

            if (!Number.isSafeInteger(targetId) || targetId <= 0) {
                bot.sendMessage(chatId, 'Укажите корректный Telegram ID: /admin add ID');
                return;
            }

            if (subcommand === "add") {
                adminIDS.add(targetId);
                saveAdmins();
                bot.sendMessage(chatId, `Администратор ${targetId} добавлен.`);
            } else {
                if (targetId === OWNER_ID) {
                    adminIDS.add(OWNER_ID);
                    saveAdmins();
                    bot.sendMessage(chatId, 'Нельзя удалить главного администратора.');
                    return;
                }

                if (!adminIDS.delete(targetId)) {
                    bot.sendMessage(chatId, 'Этот ID не является администратором.');
                    return;
                }

                saveAdmins();
                bot.sendMessage(chatId, `Администратор ${targetId} удалён.`);
            }

            return;
        }

        sendAdminHelp(chatId);
        return;
    }

    if (chatIDS.indexOf(chatId) === -1) {
        bot.sendMessage(chatId, "Cначала <b>используйте команду</b> <b>/start</b> ", { parse_mode: 'HTML' });
        return;
    }

    const indexOfObject = classesExemplars.findIndex(obj => obj.hasOwnProperty(chatId));
    const objectLink = classesExemplars[indexOfObject][chatId];

    if (uiController && await uiController.handleMessage(message)) return;

    if (objectLink.aiInputMode && (messageText === '/c' || messageText === '/cancel')) {
        objectLink.aiInputMode = '';
        delete objectLink.aiInputMessageId;
        delete objectLink.aiPendingTokenValue;
        delete objectLink.aiPendingRenameIndex;
        writeUpdatesToFile(objectLink, chatId);
        sendAiPanel(chatId, objectLink, uiController && uiController.currentMessageId(chatId));
        return;
    }

    if (objectLink.aiInputMode === 'prompt') {
        let promptText = '';
        const promptUploadedAsFile = Boolean(message.document);
        if (typeof messageText === 'string') {
            promptText = messageText.trim();
        } else if (message.document) {
            const filename = String(message.document.file_name || '').toLowerCase();
            if (!filename.endsWith('.txt')) {
                bot.sendMessage(chatId, 'Для промпта поддерживаются только текстовые файлы .txt.');
                return;
            }
            if (Number(message.document.file_size || 0) > getRuntimeNumber('maxPromptFileKb') * FILE_SIZE_UNITS.BYTES_PER_KILOBYTE) {
                bot.sendMessage(chatId, `TXT-файл слишком большой. Максимальный размер — ${getRuntimeNumber('maxPromptFileKb')} КБ.`);
                return;
            }
            try {
                const fileUrl = await bot.getFileLink(message.document.file_id);
                const response = await fetch(String(fileUrl), { signal: AbortSignal.timeout(getRuntimeNumber('telegramFileDownloadTimeoutMs')) });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                promptText = (await response.text()).replace(/^\uFEFF/, '').trim();
            } catch (error) {
                bot.sendMessage(chatId, `Не удалось прочитать TXT-файл: ${error.message}`);
                return;
            }
        } else {
            bot.sendMessage(chatId, 'Отправьте промпт одним текстовым сообщением или TXT-файлом. Для отмены — /c.');
            return;
        }
        if (promptText === '.') promptText = '';
        if (promptText.length > getRuntimeNumber('maxPromptCharacters')) {
            bot.sendMessage(chatId, `Промпт превышает лимит ${getRuntimeNumber('maxPromptCharacters').toLocaleString('ru-RU')} символов. Сократите текст или отправьте другой TXT-файл.`);
            return;
        }
        if (messageText && messageText.startsWith('/') && messageText !== '/saveprompt') {
            bot.sendMessage(chatId, 'Это не текст промпта. Отправьте его одним сообщением или используйте /c для отмены.');
            return;
        }
        objectLink.aiCustomPrompt = promptText;
        objectLink.aiFilterEnabled = Boolean(objectLink.aiFilterEnabled && promptText && getAiApiKeys(objectLink).length);
        objectLink.aiInputMode = '';
        const promptSuccessMessageId = objectLink.aiInputMessageId;
        delete objectLink.aiInputMessageId;
        await writeUpdatesToFile(objectLink, chatId);
        if (promptUploadedAsFile && promptSuccessMessageId) {
            await bot.editMessageReplyMarkup({ chat_id: chatId, message_id: promptSuccessMessageId, inline_keyboard: [] }).catch(() => {});
        }
        await showTransientAiSuccess(
            chatId,
            objectLink,
            promptText ? `✅ <b>Промпт успешно сохранён.</b> Символов: ${promptText.length}.` : '✅ <b>Промпт очищен.</b> AI-фильтр выключен до добавления нового промпта.',
            sendAiPanel,
            promptUploadedAsFile ? null : promptSuccessMessageId,
            promptUploadedAsFile
        );
        return;
    }

    if (objectLink.aiInputMode && ['apiKey', 'apiKeyName', 'tokenName'].includes(objectLink.aiInputMode)) {
        const inputMode = objectLink.aiInputMode;
        if (typeof messageText !== 'string') {
            bot.sendMessage(chatId, 'Ожидается текстовое сообщение. Для отмены — /c.');
            return;
        }
        const input = messageText.trim();
        if (!input || input.startsWith('/')) {
            bot.sendMessage(chatId, 'Введите корректное значение текстом. Для отмены — /c.');
            return;
        }

        if (inputMode === 'apiKey') {
            const apiKey = input;
            const currentKeys = getAiApiKeys(objectLink);
            if (apiKey.length < getRuntimeNumber('minGeminiApiKeyLength') || apiKey.length > getRuntimeNumber('maxGeminiApiKeyLength')) {
                bot.sendMessage(chatId, `Похоже, это не API-токен. Допустимая длина: от ${getRuntimeNumber('minGeminiApiKeyLength')} до ${getRuntimeNumber('maxGeminiApiKeyLength')} символов. Проверьте значение и попробуйте снова или отправьте /c.`);
                return;
            }
            if (currentKeys.length >= MAX_GEMINI_API_KEYS) {
                objectLink.aiInputMode = '';
                sendAiPanel(chatId, objectLink, uiController && uiController.currentMessageId(chatId));
                return;
            }
            if (currentKeys.includes(apiKey)) {
                objectLink.aiInputMode = '';
                bot.sendMessage(chatId, 'Этот токен уже добавлен.');
                sendAiPanel(chatId, objectLink, uiController && uiController.currentMessageId(chatId));
                return;
            }
            let statusMessage;
            const previousInputMessageId = objectLink.aiInputMessageId || (uiController && uiController.currentMessageId(chatId));
            if (previousInputMessageId) {
                try {
                    await bot.editMessageText('🔄 <b>ИДЁТ ЗАПРОС</b> — проверяю токен тестовым запросом к Gemini…', { chat_id: chatId, message_id: previousInputMessageId, parse_mode: 'HTML', reply_markup: { inline_keyboard: [] } });
                    statusMessage = { message_id: previousInputMessageId };
                } catch (_) { /* fall back to a new status message */ }
            }
            if (!statusMessage) statusMessage = await bot.sendMessage(chatId, '🔄 <b>ИДЁТ ЗАПРОС</b> — проверяю токен тестовым запросом к Gemini…', { parse_mode: 'HTML' });
            objectLink.aiInputMessageId = statusMessage.message_id;
            try {
                await testGeminiApiKey(apiKey);
                objectLink.aiPendingTokenValue = apiKey;
                objectLink.aiInputMode = 'apiKeyName';
                await bot.editMessageText('✅ <b>УСПЕШНО</b> — токен прошёл проверку.\n\nТеперь введите понятное название токена (до указанного в настройках лимита символов).', { chat_id: chatId, message_id: statusMessage.message_id, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: 'Отмена', callback_data: 'ai_cancel_input' }]] } });
            } catch (error) {
                console.error('Ошибка проверки Gemini API-токена:', error.message);
                objectLink.aiInputMode = '';
                delete objectLink.aiPendingTokenValue;
                await bot.editMessageText(`❌ <b>ОШИБКА. ПОПРОБУЙТЕ СНОВА</b>\n\n${String(error.message).slice(0, getRuntimeNumber('aiTokenErrorTextLength'))}`, { chat_id: chatId, message_id: statusMessage.message_id, parse_mode: 'HTML' }).catch(() => {});
                await delay(getRuntimeNumber('aiTokenErrorNoticeMs'));
                const panelMessage = await sendAiPanel(chatId, objectLink, statusMessage.message_id);
                if (panelMessage && panelMessage.message_id && uiController && uiController.updateMessageId) uiController.updateMessageId(chatId, panelMessage.message_id);
                delete objectLink.aiInputMessageId;
            }
            return;
        }

        if (inputMode === 'apiKeyName') {
            const apiKey = objectLink.aiPendingTokenValue;
            const keys = getAiApiKeys(objectLink);
            if (!apiKey || keys.includes(apiKey) || keys.length >= MAX_GEMINI_API_KEYS) {
                objectLink.aiInputMode = '';
                delete objectLink.aiPendingTokenValue;
                sendAiPanel(chatId, objectLink, uiController && uiController.currentMessageId(chatId));
                return;
            }
            const name = input === '.' ? `Токен ${keys.length + 1}` : input.slice(0, getRuntimeNumber('maxGeminiTokenNameLength'));
            const hadKeys = keys.length > 0;
            objectLink.aiApiKeys = [...keys, apiKey];
            objectLink.aiApiKeyNames = [...(Array.isArray(objectLink.aiApiKeyNames) ? objectLink.aiApiKeyNames : []), name];
            delete objectLink.aiApiKey;
            delete objectLink.aiPendingTokenValue;
            objectLink.aiInputMode = '';
            if (!hadKeys) {
                objectLink.aiFilterEnabled = false;
                objectLink.aiCurrentKeyIndex = 0;
                objectLink.aiCurrentModelIndex = 0;
            }
            if (!Number.isInteger(objectLink.aiCurrentKeyIndex) || objectLink.aiCurrentKeyIndex < 0 || objectLink.aiCurrentKeyIndex >= objectLink.aiApiKeys.length) objectLink.aiCurrentKeyIndex = 0;
            if (!Number.isInteger(objectLink.aiCurrentModelIndex) || objectLink.aiCurrentModelIndex < 0 || objectLink.aiCurrentModelIndex >= GEMINI_MODELS.length) objectLink.aiCurrentModelIndex = 0;
            const tokenSuccessMessageId = objectLink.aiInputMessageId;
            delete objectLink.aiInputMessageId;
            await writeUpdatesToFile(objectLink, chatId);
            await showTransientAiSuccess(chatId, objectLink, `✅ <b>Токен «${name.replace(/[<>]/g, '')}» успешно сохранён.</b>`, sendAiPanel, tokenSuccessMessageId);
            return;
        }

        if (inputMode === 'tokenName') {
            const index = Number(objectLink.aiPendingRenameIndex);
            if (!Number.isInteger(index) || !getAiApiKeys(objectLink)[index]) {
                objectLink.aiInputMode = '';
                delete objectLink.aiPendingRenameIndex;
                sendAiTokensPanel(chatId, objectLink, uiController && uiController.currentMessageId(chatId));
                return;
            }
            if (!Array.isArray(objectLink.aiApiKeyNames)) objectLink.aiApiKeyNames = [];
            while (objectLink.aiApiKeyNames.length < getAiApiKeys(objectLink).length) objectLink.aiApiKeyNames.push(`Токен ${objectLink.aiApiKeyNames.length + 1}`);
            objectLink.aiApiKeyNames[index] = input.slice(0, getRuntimeNumber('maxGeminiTokenNameLength'));
            objectLink.aiInputMode = '';
            delete objectLink.aiPendingRenameIndex;
            const renameSuccessMessageId = objectLink.aiInputMessageId;
            delete objectLink.aiInputMessageId;
            await writeUpdatesToFile(objectLink, chatId);
            await showTransientAiSuccess(chatId, objectLink, '✅ <b>Название токена обновлено.</b>', sendAiTokensPanel, renameSuccessMessageId);
            return;
        }
    }

    if (messageText === '/ai') {
        sendAiPanel(chatId, objectLink);
        return;
    }

    if (messageText === "/startmonitoring") {
        if (objectLink.adminBlocked || (adminServer && adminServer.getPermissions(chatId).blocked)) {
            bot.sendMessage(chatId, 'Доступ к мониторингу ограничен администратором.');
            return;
        }
        if (objectLink.ban) {
            bot.sendMessage(chatId, `Вы <b>не можете</b> начать мониторинг\nиз за <b>действующей блокировки</b>.\n\nПопробуйте снова в\n<b>${(objectLink.lastTimeBan).toLocaleString('ru-RU', OPTIONS_FOR_DATE)}</b>`, { parse_mode: 'HTML' });
            return;
        }

        if (objectLink.filters.length === 0) {
            bot.sendMessage(chatId, "Сначала <b>добавьте фильтр(ы)</b> для поиска!\n<b>/addfilter</b>", { parse_mode: 'HTML' });
            return;
        }

        if (objectLink.statusText === objectLink.statusesTxtObj.monitoringOn) {
            bot.sendMessage(chatId, "Мониторинг <b>уже работает!</b>\n<b>/infoaboutprogram</b>", { parse_mode: 'HTML' });
            return;
        }

        objectLink.statusText = objectLink.statusesTxtObj.monitoringOn;
        objectLink.timeOfExecution = new Date();

        bot.sendMessage(chatId, "Мониторинг <b>успешно начат!</b>\n<b>/infoaboutprogram</b>", { parse_mode: 'HTML' });

        writeUpdatesToFile(objectLink, chatId);
    }

    if (messageText === "/infoaboutprogram") {
        bot.sendMessage(chatId, objectLink.allOptions(), { parse_mode: 'HTML' });
    }

    if (messageText === "/addfilter") {
        if (objectLink.filters.length >= Number(getRuntimeConstant('maxFiltersPerUser'))) {
            bot.sendMessage(chatId, `<b>Достигнут лимит в ${Number(getRuntimeConstant('maxFiltersPerUser'))} фильтров.</b> Удалите ненужные фильтры через меню «Мои фильтры».`, { parse_mode: 'HTML' });
            return;
        }
        await uiController.openAddFilter(chatId, objectLink);
        return;
    }

    if (messageText === "/deletefilter") {
        await uiController.openFilters(chatId, objectLink);
        return;
    }

    if (messageText === "/stopmonitoring") {
        if (objectLink.statusText === objectLink.statusesTxtObj.monitoringOff) {
            bot.sendMessage(chatId, "<b>Мониторинг не запущен</b>, чтобы его останавливать!", { parse_mode: 'HTML' });
            return;
        }

        objectLink.statusText = objectLink.statusesTxtObj.monitoringOff;
        objectLink.timeOfExecution = "-";

        bot.sendMessage(chatId, "Мониторинг <b>успешно остановлен!</b>", { parse_mode: 'HTML' });

        writeUpdatesToFile(objectLink, chatId);
    }
});

const findInTextMatch = (description, filters) => {
    const arrOfTags = String(filters.tags || "").split(";");

    for (let j = 0; j < arrOfTags.length; j++) {
        const tag = arrOfTags[j].trim();

        if (tag === "") continue;
        if (tag === "Поиск по всем объявлениям в категории") return true;

        if (String(description).toLocaleLowerCase("ru").includes(tag.toLocaleLowerCase("ru"))) return true;
    }

    return false;
};

const findExcludedTextMatch = (description, filters) => {
    const arrOfTags = String(filters.excludeTags || "").split(";");

    return arrOfTags.some(tag => tag.trim() !== "" && String(description).toLocaleLowerCase("ru").includes(tag.trim().toLocaleLowerCase("ru")));
};

const isTownMatch = (stateIdCurrent, townIdCurrent, stateIdFilter, townIdFilter) => {
    if (townIdFilter === "") return true;
    if (stateIdCurrent !== stateIdFilter) return false;
    if (townIdCurrent !== townIdFilter) return false;

    return true;
};

const isCategoryMatch = (categoryIdCurrent, categoryIdFilter, subcategoryIdFilter) => {
    const current = Number(categoryIdCurrent);
    const category = Number(categoryIdFilter);

    if (!Number.isFinite(current) || !Number.isFinite(category) || category === 0) return false;

    if (subcategoryIdFilter !== "" && subcategoryIdFilter !== undefined && subcategoryIdFilter !== null) {
        return current === Number(subcategoryIdFilter);
    }

    return Math.floor(current / KUFAR_CATEGORY_GROUP_DIVISOR) === Math.floor(category / KUFAR_CATEGORY_GROUP_DIVISOR) || current === category;
};

async function searchMatch(dataArr) {
    for (let i = 0; i < dataArr.length; i++) {
        for (let j = 0; j < classesExemplars.length; j++) {
            let key = Object.keys(classesExemplars[j])[0];

            if (classesExemplars[j][key].statusText === classesExemplars[j][key].statusesTxtObj.monitoringOff) continue;
            const permissions = adminServer ? adminServer.getPermissions(key) : { blocked: false };
            if (classesExemplars[j][key].adminBlocked || permissions.blocked) continue;

            for (let k = 0; k < classesExemplars[j][key].filters.length; k++) {
                let filterElement = classesExemplars[j][key].filters[k];

                if (!isTownMatch(dataArr[i].state, dataArr[i].town, filterElement.state, filterElement.town)) continue;
                if (!isCategoryMatch(dataArr[i].category, filterElement.category, filterElement.subCategory)) continue;
                if (!(filterElement.maxPrice >= dataArr[i].priceByn && dataArr[i].priceByn >= filterElement.minPrice)) continue;

                const searchableText = `${dataArr[i].title || ''} ${dataArr[i].description || ''} ${dataArr[i].categoryTxt || ''}`;

                if (!findInTextMatch(searchableText, filterElement)) continue;
                if (findExcludedTextMatch(searchableText, filterElement)) continue;

                classesExemplars[j][key].arrForAlarms.push(dataArr[i]);
            }
        }
    }
}

async function sendNotification() {
    while (true) {
        await waitForMaintenanceRelease();
        for (let i = 0; i < classesExemplars.length; i++) {
            await waitForMaintenanceRelease();
            let linkArrForAlarms = classesExemplars[i][chatIDS[i]].arrForAlarms;
            let objectLink = classesExemplars[i][chatIDS[i]];
            let aiQueueDetached = false;

            if (linkArrForAlarms.length > 0) {
                const userPermissions = adminServer ? adminServer.getPermissions(chatIDS[i]) : { aiAllowed: true, auditAllowed: true, blocked: false };
                if (userPermissions.blocked || objectLink.adminBlocked) {
                    objectLink.arrForAlarms = [];
                    continue;
                }
                let aiWasActive = getAiApiKeys(objectLink).length > 0 && objectLink.aiFilterEnabled && userPermissions.aiAllowed && !userPermissions.blocked;

                let originalBatch = null;
                if (aiWasActive) {
                    originalBatch = linkArrForAlarms.slice();

                    objectLink.arrForAlarms = [];
                    aiQueueDetached = true;

                    linkArrForAlarms = await filterAdsWithAi(objectLink, originalBatch, chatIDS[i]);
                    await waitForMaintenanceRelease();
                    const latestPermissions = adminServer ? adminServer.getPermissions(chatIDS[i]) : userPermissions;
                    if (latestPermissions.blocked || objectLink.adminBlocked) {
                        objectLink.arrForAlarms = [];
                        continue;
                    }
                    if (!latestPermissions.aiAllowed) {
                        linkArrForAlarms = originalBatch;
                        aiWasActive = false;
                    }
                }

                if (aiWasActive) {
                    const currentModel = GEMINI_MODELS[
                        Number.isInteger(objectLink.aiCurrentModelIndex)
                            ? objectLink.aiCurrentModelIndex
                            : 0
                    ];

                    const errorGroups = new Map();

                    for (const ad of linkArrForAlarms) {
                        if (ad.aiError || ad.aiMark === '⚠️') {
                            const errorCode = ad.aiErrorCode
                                || details.classifyError(ad.aiReason || 'AI не вернул решение');

                            if (!errorGroups.has(errorCode)) {
                                errorGroups.set(errorCode, []);
                            }

                            errorGroups.get(errorCode).push(ad);
                            // Ошибки регистрируем одной компактной записью на группу ниже.
                            // Не создаём сначала отдельный отчёт на каждое объявление.
                            continue;
                        }

                        details.recordAdOutcome(
                            chatIDS[i],
                            ad,
                            ad.aiModel || currentModel
                        );
                    }

                    for (const [errorCode, errorAds] of errorGroups) {
                        details.recordBatchError(
                            chatIDS[i],
                            errorAds,
                            errorAds[0].aiModel || currentModel,
                            errorCode
                        );
                    }
                }

                for (const ad of linkArrForAlarms) {
                    ad.contractPriceSoundEnabled = getAiContractPriceSoundEnabled(objectLink);
                }

                // Сначала один раз строим коллаж, затем оба бота используют один и тот же Buffer.
                await prepareAdTelegramPhotos(linkArrForAlarms, 3);
                await waitForMaintenanceRelease();

                const latestPermissionsBeforeSend = adminServer ? adminServer.getPermissions(chatIDS[i]) : userPermissions;
                if (latestPermissionsBeforeSend.blocked || objectLink.adminBlocked) {
                    objectLink.arrForAlarms = [];
                    continue;
                }
                if (latestPermissionsBeforeSend.auditAllowed && !latestPermissionsBeforeSend.blocked) {
                    secondBotAudit.sendAuditBatch(chatIDS[i], linkArrForAlarms)
                        .catch(error => console.error('Ошибка отправки пачки в аудит-бот:', error.message));
                }

                if (aiWasActive && !getAiSendRejected(objectLink)) {
                    linkArrForAlarms = linkArrForAlarms.filter(ad => ad.aiMark !== '❌');
                }

                await waitForMaintenanceRelease();
                if (checkSpamAlarm(objectLink, chatIDS[i], linkArrForAlarms.length)) continue;

                for (let j = 0; j < linkArrForAlarms.length; j++) {
                    await waitForMaintenanceRelease();
                    const currentPermissions = adminServer ? adminServer.getPermissions(chatIDS[i]) : userPermissions;
                    if (currentPermissions.blocked || objectLink.adminBlocked) {
                        objectLink.arrForAlarms = [];
                        break;
                    }
                    const ad = linkArrForAlarms[j];

                    const randomEmoji = EMOJIES[Math.floor(Math.random() * EMOJIES.length)];
                    const escapeHtml = value => String(value ?? '')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/\"/g, '&quot;')
                        .replace(/'/g, '&#39;');
                    const hasContractPrice = Number(ad.priceByn) === 0;
                    const price = hasContractPrice ? 'Договорная' : `${ad.priceByn} BYN`;
                    const adLink = /^https?:\/\//i.test(String(ad.link || '')) ? String(ad.link) : '';
                    const title = escapeHtml(ad.title || 'Без названия');
                    const linkedTitle = adLink ? `<a href="${escapeHtml(adLink)}">${title}</a>` : title;
                    const sellerId = String(ad.sellerId || '').trim();
                    const sellerUrl = sellerId ? `https://www.kufar.by/user/${encodeURIComponent(sellerId)}` : '';
                    const sellerLine = sellerUrl
                        ? `<a href="${sellerUrl}">Ссылка на продавца</a>`
                        : 'Ссылка на продавца недоступна';
                    const phoneStatus = ad.isPhone ? 'номер скрыт' : 'номер есть';

                    let aiInfo = '';
                    if (ad.aiError || ad.aiMark === '⚠️') {
                        const reportUrl = details.getReportUrl(chatIDS[i], ad.aiReportId);
                        aiInfo = reportUrl
                            ? `⚠️ Ошибка AI. <a href="${escapeHtml(reportUrl)}">Открыть отчёт</a>`
                            : '⚠️ Ошибка AI. Отчёт временно недоступен.';
                    } else if (getAiShowExplanations(objectLink) && ad.aiMark) {
                        const decisionTitle = ad.aiPhotoAnalyzed ? 'Решение AI (фото)' : 'Решение AI';
                        aiInfo = `${decisionTitle}: ${escapeHtml(ad.aiMark)}\nПочему: ${escapeHtml(ad.aiReason || 'Причина не указана')}`;
                    }

                    const messageParts = [
                        `${randomEmoji} ${linkedTitle}`,
                        `Цена: ${escapeHtml(price)}`,
                        `Описание: ${escapeHtml(String(ad.description || '').slice(0, getRuntimeNumber('maxAdDescriptionLength')))}`,
                        `Область: ${escapeHtml(ad.stateTxt || '-')}${ad.townTxt ? ` / ${escapeHtml(ad.townTxt)}` : ''}`,
                        `Категория: ${escapeHtml(ad.categoryTxt || '-')}`,
                        `${sellerLine}, ${phoneStatus}`
                    ];
                    if (aiInfo) messageParts.push(aiInfo);
                    const messageString = messageParts.join('\n\n').slice(0, getRuntimeNumber('maxAdNotificationLength'));

                    const isRejected = ad.aiMark === '❌';
                    const isContractPriceMuted = hasContractPrice && !getAiContractPriceSoundEnabled(objectLink);
                    const messageOptions = {
                        parse_mode: 'HTML',
                        disable_notification: isRejected || isContractPriceMuted,
                        disable_web_page_preview: true
                    };
                    const photo = await getAdTelegramPhoto(ad);
                    await waitForMaintenanceRelease();

                    if (!photo) {
                        bot.sendMessage(chatIDS[i], messageString, messageOptions)
                            .catch(error => console.error('Ошибка отправки текста:', error.message));
                        continue;
                    }

                    sendPhotoWithRetry(bot, chatIDS[i], photo, {
                        caption: messageString,
                        ...messageOptions
                    }).catch(error => {
                        console.error('Ошибка отправки фотографии:', error.message);
                        bot.sendMessage(chatIDS[i], messageString, messageOptions)
                            .catch(fallbackError => console.error('Ошибка резервной отправки текста:', fallbackError.message));
                    });
                }

                if (!aiQueueDetached) {
                    classesExemplars[i][chatIDS[i]].arrForAlarms = [];
                }
            }
        }

        await delay(getRuntimeNumber('telegramMainNotificationGapMs'));
    }
}
sendNotification();

const checkSpamAlarm = (objectLink, chatId, alarmsCount) => {
    if (alarmsCount > Number(getRuntimeConstant('maxAlarmsPerMinute'))) {
        objectLink.ban = true;

        const firstBanMinutes = Number(getRuntimeConstant('firstBanMinutes'));
        const banMultiplier = Number(getRuntimeConstant('banMultiplier'));
        let millisecondsBan = objectLink.bansCount * (firstBanMinutes * TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MILLISECONDS_PER_SECOND);
        objectLink.lastTimeBan = new Date((new Date()).getTime() + millisecondsBan);

        objectLink.arrForAlarms = [];

        objectLink.statusText = objectLink.statusesTxtObj.monitoringOff;
        objectLink.timeOfExecution = "-";

        bot.sendMessage(chatId, `<b>Мониторинг остановлен</b> на <b>${objectLink.bansCount * firstBanMinutes}</b> минут(ы)\nиз за большого количества\nпотенциальных уведомлений!\n\n<b>Измените фильтры</b> для более узкого\nпоиска и попробуйте снова.\n\nБлокировка до:\n<b>${(objectLink.lastTimeBan).toLocaleString('ru-RU', OPTIONS_FOR_DATE)}</b>`, { parse_mode: 'HTML' });

        objectLink.bansCount *= banMultiplier;

        writeUpdatesToFile(objectLink, chatId);

        return true;
    }

    return false;
};

async function checkForRemoveBan() {
    while (true) {
        await waitForMaintenanceRelease();
        for (let i = 0; i < classesExemplars.length; i++) {
            await waitForMaintenanceRelease();
            let objectLink = classesExemplars[i][chatIDS[i]];

            if (!objectLink.ban) continue;

            let millisecondsBan = millisecOfTwoDates(objectLink.lastTimeBan, new Date());

            if (millisecondsBan > 0) continue;

            objectLink.ban = false;
            objectLink.lastTimeBan = 0;

            bot.sendMessage(chatIDS[i], `Мониторинг снова <b>может быть запущен</b>!\n\n<b>Проверьте фильтры</b> перед началом мониторинга!\n<b>/infoaboutprogram</b>`, { parse_mode: 'HTML' });

            writeUpdatesToFile(objectLink, chatIDS[i]);
        }

        await delay(getRuntimeNumber('banCheckIntervalMs'));
    }
}
checkForRemoveBan();