require('dotenv').config();

const fs = require('fs');
const path = require('path');
const TelegramBot = require('./telegramCompat.js');
const details = require('./details.js');
const { getAdTelegramPhoto } = require('./adMedia.js');
const { sendPhotoWithRetry } = require('./telegramPhotoSender.js');

const {
    DIRECTORY_PATH,
    LIMIT_ALARMS_IN_MINUTE,
    LIMIT_MINUTES_FIRST_BAN,
    STEP_FOR_BANS,
    CHECK_BAN_TIMEOUT,
    OPTIONS_FOR_DATE,
    EMPTY_IMAGE_URL
} = require('./constants.js');

const { delay } = require('./helpers.js');
const { DEFAULT_VALUES } = require('./runtimeConstants.js');

const TOKEN_2 = process.env.TOKEN_2;
const SUBSCRIBERS_FILE = path.join(DIRECTORY_PATH, 'secondBotSubscribers.json');
const lastChatSendTime = new Map();
let runtimeConstantsProvider = () => ({});
const getRuntimeConstant = (key, fallback = DEFAULT_VALUES[key]) => {
    try {
        const value = runtimeConstantsProvider()?.[key];
        if (value === undefined || value === null) return fallback;
        if (typeof value === 'boolean') return value;
        return Number.isFinite(Number(value)) ? Number(value) : fallback;
    } catch (_) { return fallback; }
};

const subscribers = {};
const chatQueues = new Map();

let bot = null;
let globalSendQueue = Promise.resolve();
let lastGlobalSendTime = 0;
let maintenancePaused = false;
let maintenanceWaitPromise = Promise.resolve();
let releaseMaintenanceWait = null;

const waitForMaintenance = async () => {
    while (maintenancePaused) await maintenanceWaitPromise;
};

if (TOKEN_2) {
    bot = new TelegramBot(TOKEN_2, {
        polling: { autoStart: true }
    });

    bot.on('polling_error', error =>
        console.error('Ошибка polling второго бота:', error.message)
    );

    bot.on('error', error =>
        console.error('Ошибка второго бота:', error.message)
    );
} else {
    console.error('TOKEN_2 не задан в .env. Второй бот аудита отключён.');
}

const readSubscribers = () => {
    try {
        fs.mkdirSync(DIRECTORY_PATH, { recursive: true });

        if (!fs.existsSync(SUBSCRIBERS_FILE)) return;

        const saved = JSON.parse(
            fs.readFileSync(SUBSCRIBERS_FILE, 'utf8')
        );

        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
            return;
        }

        for (const [chatId, data] of Object.entries(saved)) {
            if (!data || typeof data !== 'object') continue;

            subscribers[String(chatId)] = {
                chatId: Number(chatId),
                enabled: data.enabled !== false,
                ban: Boolean(data.ban),
                bansCount:
                    Number.isFinite(Number(data.bansCount)) &&
                    Number(data.bansCount) > 0
                        ? Number(data.bansCount)
                        : 1,
                lastTimeBan: data.lastTimeBan || 0
            };
        }
    } catch (error) {
        console.error(
            'Ошибка чтения подписчиков второго бота:',
            error.message
        );
    }
};

const saveSubscribers = () => {
    try {
        fs.mkdirSync(DIRECTORY_PATH, { recursive: true });

        const temporaryFile = `${SUBSCRIBERS_FILE}.tmp-${process.pid}-${Date.now()}`;
        fs.writeFileSync(temporaryFile, JSON.stringify(subscribers, null, 2), { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(temporaryFile, SUBSCRIBERS_FILE);
    } catch (error) {
        console.error(
            'Ошибка сохранения подписчиков второго бота:',
            error.message
        );
    }
};

readSubscribers();

const getBotLink = async () => {
    if (!bot) throw new Error('Не задан TOKEN_2 в файле .env');

    const info = await bot.getMe();

    if (!info.username) {
        throw new Error('У второго бота не найден username');
    }

    return `https://t.me/${info.username}`;
};

const getSubscriber = chatId => subscribers[String(chatId)];

const getSubscriberStatus = chatId => {
    const subscriber = getSubscriber(chatId);
    if (!subscriber) return { everStarted: false, enabled: false, banned: false, banUntil: null };
    return {
        everStarted: true,
        enabled: Boolean(subscriber.enabled),
        banned: Boolean(subscriber.ban),
        banUntil: subscriber.lastTimeBan || null
    };
};

const setSubscriberEnabled = (chatId, enabled) => {
    const subscriber = getSubscriber(chatId);
    if (!subscriber) return false;
    subscriber.enabled = Boolean(enabled);
    saveSubscribers();
    return true;
};

const removeSubscriber = chatId => {
    const key = String(chatId);
    if (!Object.prototype.hasOwnProperty.call(subscribers, key)) return false;
    delete subscribers[key];
    chatQueues.delete(key);
    lastChatSendTime.delete(key);
    saveSubscribers();
    return true;
};

const reloadSubscribers = () => {
    for (const key of Object.keys(subscribers)) delete subscribers[key];
    readSubscribers();
};

const getLastTimeBan = subscriber => {
    if (!subscriber.lastTimeBan) return 0;

    const timestamp = new Date(subscriber.lastTimeBan).getTime();

    return Number.isFinite(timestamp) ? timestamp : 0;
};

const checkSubscriberBan = (chatId, subscriber) => {
    if (!subscriber.ban) return false;

    const banUntil = getLastTimeBan(subscriber);

    if (banUntil > Date.now()) return true;

    subscriber.ban = false;
    subscriber.lastTimeBan = 0;
    saveSubscribers();

    if (bot) {
        bot.sendMessage(
            chatId,
            '✅ Ограничение второго бота закончилось. Аудит объявлений снова работает.'
        ).catch(error =>
            console.error(
                'Ошибка уведомления об окончании бана второго бота:',
                error.message
            )
        );
    }

    return false;
};

const sendGloballyLimited = task => {
    const nextTask = globalSendQueue.catch(() => {}).then(async () => {
        const wait = Math.max(
            0,
            lastGlobalSendTime + getRuntimeConstant('auditBotGlobalSendGapSeconds') * TIME_UNITS.MILLISECONDS_PER_SECOND - Date.now()
        );

        if (wait > 0) await delay(wait);

        try {
            return await task();
        } finally {
            lastGlobalSendTime = Date.now();
        }
    });

    globalSendQueue = nextTask.catch(() => {});

    return nextTask;
};

const sendText = (chatId, text, options = {}) =>
    sendGloballyLimited(() => bot.sendMessage(chatId, text, options));

const waitForChatRate = async chatId => {
    const key = String(chatId);
    const lastSend = lastChatSendTime.get(key) || 0;

    const wait = Math.max(
        0,
        lastSend + getRuntimeConstant('auditBotDelayBetweenAdsMs') - Date.now()
    );

    if (wait > 0) await delay(wait);
};

const escapeHtml = value =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const formatAdMessage = (ad, chatId) => {
    let aiInfo = '';

    if (ad.aiError || ad.aiMark === '⚠️') {
        const reportUrl = ad.aiReportId ? details.getReportUrl(chatId, ad.aiReportId) : null;
        aiInfo = reportUrl
            ? `⚠️ Ошибка AI. <a href="${escapeHtml(reportUrl)}">Отчёт об ошибке</a>`
            : '⚠️ Ошибка AI. Отчёт временно недоступен.';
    } else if (ad.aiMark) {
        const decisionTitle = ad.aiPhotoAnalyzed ? 'Решение AI (фото)' : 'Решение AI';
        aiInfo = `${decisionTitle}: ${escapeHtml(ad.aiMark)}\nПочему: ${escapeHtml(ad.aiReason || 'Причина не указана')}`;
    } else {
        aiInfo = '⚪ AI не оценивал это объявление (фильтр выключен или нет доступного токена).';
    }

    const hasContractPrice = Number(ad.priceByn) === 0;
    const price = hasContractPrice ? 'Договорная' : `${escapeHtml(ad.priceByn)} BYN`;
    const link = String(ad.link || '');
    const safeAdLink = /^https?:\/\//i.test(link) ? escapeHtml(link) : '';
    const title = escapeHtml(ad.title || 'Без названия');
    const linkedTitle = safeAdLink ? `<a href="${safeAdLink}">${title}</a>` : title;
    const sellerId = String(ad.sellerId || '').trim();
    const sellerUrl = sellerId ? `https://www.kufar.by/user/${encodeURIComponent(sellerId)}` : '';
    const sellerLine = sellerUrl
        ? `<a href="${sellerUrl}">Ссылка на продавца</a>`
        : 'Ссылка на продавца недоступна';
    const phoneStatus = ad.isPhone ? 'номер скрыт' : 'номер есть';

    const messageParts = [
        linkedTitle,
        `Цена: ${price}`,
        `Описание: ${escapeHtml(String(ad.description || '').slice(0, getRuntimeNumber('maxAdDescriptionLength')))}`,
        `Область: ${escapeHtml(ad.stateTxt || '-')}${ad.townTxt ? ` / ${escapeHtml(ad.townTxt)}` : ''}`,
        `Категория: ${escapeHtml(ad.categoryTxt || '-')}`,
        `${sellerLine}, ${phoneStatus}`,
        `[АУДИТ AI] ${aiInfo}`
    ];

    return messageParts.join('\n\n').slice(0, getRuntimeNumber('maxAdNotificationLength'));
};

const sendAuditAd = async (chatId, ad) => {
    if (!bot) return;

    const message = formatAdMessage(ad, chatId);
    const hasContractPrice = Number(ad.priceByn) === 0;
    const messageOptions = {
        parse_mode: 'HTML',
        disable_notification: hasContractPrice && ad.contractPriceSoundEnabled === false,
        disable_web_page_preview: true
    };

    const photo = ad.telegramPhotoPromise
        ? await ad.telegramPhotoPromise
        : await getAdTelegramPhoto(ad);
    if (!photo) {
        await sendText(chatId, message, messageOptions);
        return;
    }

    try {
        await sendGloballyLimited(() => sendPhotoWithRetry(bot, chatId, photo, {
            caption: message,
            ...messageOptions
        }));
    } catch (error) {
        console.error(
            'Ошибка фотографии в аудит-боте, отправляю текст:',
            error.message
        );
        await sendText(chatId, message, messageOptions);
    }
};

const checkSpamAlarm = async (chatId, subscriber, alarmsCount) => {
    const maxAlarms = getRuntimeConstant('maxAlarmsPerMinute');
    if (alarmsCount <= maxAlarms) return false;

    subscriber.ban = true;

    const firstBanMinutes = getRuntimeConstant('firstBanMinutes');
    const banMultiplier = getRuntimeConstant('banMultiplier');
    const banMinutes = subscriber.bansCount * firstBanMinutes;

    subscriber.lastTimeBan = new Date(
        Date.now() + banMinutes * TIME_UNITS.MILLISECONDS_PER_SECOND * TIME_UNITS.SECONDS_PER_MINUTE
    );

    const banUntil = new Date(
        subscriber.lastTimeBan
    ).toLocaleString('ru-RU', OPTIONS_FOR_DATE);

    subscriber.bansCount *= banMultiplier;
    saveSubscribers();

    await sendText(
        chatId,
        `⛔ Аудит-бот временно остановил отправку из-за большого количества совпавших объявлений.\n\n` +
        `Ограничение: ${banMinutes} минут(ы).\n\n` +
        `Уточните фильтры в основном боте.\n` +
        `Ограничение действует до: ${banUntil}`
    ).catch(error =>
        console.error(
            'Ошибка уведомления о бане второго бота:',
            error.message
        )
    );

    return true;
};

const processAuditBatch = async (chatId, ads) => {
    const subscriber = getSubscriber(chatId);

    if (!subscriber || !subscriber.enabled || !bot) return false;
    if (checkSubscriberBan(chatId, subscriber)) return false;
    if (!ads.length) return false;

    if (await checkSpamAlarm(chatId, subscriber, ads.length)) {
        return false;
    }

    for (let i = 0; i < ads.length; i++) {
        const latestSubscriber = getSubscriber(chatId);

        if (
            !latestSubscriber ||
            !latestSubscriber.enabled ||
            checkSubscriberBan(chatId, latestSubscriber)
        ) {
            return false;
        }

        await waitForChatRate(chatId);

        try {
            await sendAuditAd(Number(chatId), ads[i]);
        } catch (error) {
            console.error(
                'Ошибка отправки объявления в аудит-бот:',
                error.message
            );
        } finally {
            lastChatSendTime.set(String(chatId), Date.now());
        }
    }

    return true;
};

const sendAuditBatch = (chatId, ads) => {
    if (maintenancePaused || !bot || !Array.isArray(ads) || ads.length === 0) {
        return Promise.resolve(false);
    }

    const subscriber = getSubscriber(chatId);

    if (!subscriber || !subscriber.enabled) {
        return Promise.resolve(false);
    }

    // Копируем пачку сразу: основной бот после вызова может очистить очередь.
    const batch = ads.map(ad => {
        const copy = {
            ...ad,
            img: Array.isArray(ad.img)
                ? ad.img.map(image => ({ ...image }))
                : []
        };
        // Передаём тот же promise от оригинального объявления: коллаж не создаётся повторно.
        Object.defineProperty(copy, 'telegramPhotoPromise', {
            value: getAdTelegramPhoto(ad),
            enumerable: false
        });
        return copy;
    });

    const key = String(chatId);
    const previous = chatQueues.get(key) || Promise.resolve();

    const task = previous
        .catch(() => {})
        .then(() => processAuditBatch(Number(key), batch));

    chatQueues.set(key, task);

    task.finally(() => {
        if (chatQueues.get(key) === task) {
            chatQueues.delete(key);
        }
    }).catch(() => {});

    return task;
};

if (bot) {
    bot.on('message', async message => {
        const chatId = message.chat.id;
        const text = String(message.text || '').trim();

        if (message.chat.type !== 'private') return;

        if (text === '/start' || text.startsWith('/start ')) {
            let subscriber = getSubscriber(chatId);

            if (!subscriber) {
                subscriber = {
                    chatId,
                    enabled: true,
                    ban: false,
                    bansCount: 1,
                    lastTimeBan: 0
                };

                subscribers[String(chatId)] = subscriber;
            } else {
                subscriber.enabled = true;
            }

            saveSubscribers();

            if (checkSubscriberBan(chatId, subscriber)) {
                const banUntil = new Date(
                    subscriber.lastTimeBan
                ).toLocaleString('ru-RU', OPTIONS_FOR_DATE);

                await bot.sendMessage(
                    chatId,
                    `Аудит-бот подключён, но отправка пока заблокирована до ${banUntil}. Уточните фильтры в основном боте.`
                );

                return;
            }

            await bot.sendMessage(
                chatId,
                '✅ Аудит-бот подключён.\n\n' +
                'Я буду показывать объявления, совпавшие с сухими фильтрами основного бота, включая отклонённые AI. Вызов Gemini повторно не выполняется.\n\n' +
                'Чтобы не отвлекаться, отключите уведомления именно для этого чата в настройках Telegram. Сообщения продолжат сохраняться в истории.\n\n' +
                '/stopaudit — перестать получать аудит\n' +
                '/start — снова включить аудит'
            );

            return;
        }

        if (text === '/stopaudit') {
            const subscriber = getSubscriber(chatId);

            if (!subscriber) {
                await bot.sendMessage(
                    chatId,
                    'Сначала подключите аудит командой /start.'
                );

                return;
            }

            subscriber.enabled = false;
            saveSubscribers();

            await bot.sendMessage(
                chatId,
                'Аудит отключён. Отправка возобновится после команды /start.'
            );

            return;
        }

        if (text === '/status') {
            const subscriber = getSubscriber(chatId);

            if (!subscriber) {
                await bot.sendMessage(
                    chatId,
                    'Аудит не подключён. Отправьте /start.'
                );

                return;
            }

            if (checkSubscriberBan(chatId, subscriber)) {
                const banUntil = new Date(
                    subscriber.lastTimeBan
                ).toLocaleString('ru-RU', OPTIONS_FOR_DATE);

                await bot.sendMessage(
                    chatId,
                    `Статус: ${subscriber.enabled ? 'включён' : 'выключен'}\n` +
                    `Ограничение до: ${banUntil}`
                );

                return;
            }

            await bot.sendMessage(
                chatId,
                `Статус аудита: ${subscriber.enabled ? 'включён' : 'выключен'}\n` +
                `Порог пачки: ${getRuntimeConstant('maxAlarmsPerMinute')} объявлений.\n` +
                'Команды: /start, /stopaudit, /status'
            );
        }
    });

    async function checkForRemoveBan() {
        while (true) {
            await waitForMaintenance();
            for (const [chatId, subscriber] of Object.entries(subscribers)) {
                await waitForMaintenance();
                if (!subscriber.ban) continue;

                const banUntil = getLastTimeBan(subscriber);

                if (banUntil > Date.now()) continue;

                subscriber.ban = false;
                subscriber.lastTimeBan = 0;
                saveSubscribers();

                if (subscriber.enabled) {
                    sendText(
                        Number(chatId),
                        '✅ Ограничение аудит-бота закончилось. При новых совпадениях сухих фильтров отправка снова начнётся.'
                    ).catch(error =>
                        console.error(
                            'Ошибка уведомления об окончании ограничения:',
                            error.message
                        )
                    );
                }
            }

            await delay(getRuntimeConstant('banCheckIntervalMs'));
        }
    }

    checkForRemoveBan();
}

const setRuntimeConstants = provider => {
    runtimeConstantsProvider = typeof provider === 'function' ? provider : () => ({});
};

const pauseForMaintenance = async () => {
    if (maintenancePaused) throw new Error('Аудит-бот уже приостановлен для обслуживания.');
    maintenancePaused = true;
    maintenanceWaitPromise = new Promise(resolve => { releaseMaintenanceWait = resolve; });
    if (bot) await bot.pauseUpdates();
    await Promise.all([...chatQueues.values()].map(task => task.catch(() => {})));
    await globalSendQueue.catch(() => {});
};

const resumeFromMaintenance = () => {
    if (!maintenancePaused) return;
    maintenancePaused = false;
    const release = releaseMaintenanceWait;
    releaseMaintenanceWait = null;
    if (release) release();
    if (bot) bot.resumeUpdates();
};

module.exports = {
    getBotLink,
    sendAuditBatch,
    getSubscriberStatus,
    setSubscriberEnabled,
    removeSubscriber,
    reloadSubscribers,
    setRuntimeConstants,
    pauseForMaintenance,
    resumeFromMaintenance
};