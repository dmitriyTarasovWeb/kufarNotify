require('dotenv').config();

const fs = require('fs');
const path = require('path');
const TelegramBot = require('./telegramCompat.js');
const details = require('./details.js');
const { getAdTelegramPhoto } = require('./adMedia.js');
const { sendPhotoWithRetry } = require('./telegramPhotoSender.js');
const { createAuditBotDelivery } = require('./auditBotDelivery.js');
const { createGlobalSendLimiter } = require('./auditBotRateLimiter.js');

const {
    DIRECTORY_PATH,
    LIMIT_ALARMS_IN_MINUTE,
    LIMIT_MINUTES_FIRST_BAN,
    STEP_FOR_BANS,
    CHECK_BAN_TIMEOUT,
    OPTIONS_FOR_DATE,
    EMPTY_IMAGE_URL,
    TIME_UNITS
} = require('./constants.js');

const { delay } = require('./helpers.js');
const { DEFAULT_VALUES } = require('./runtimeConstants.js');

const TOKEN_2 = process.env.TOKEN_2;
const AUDIT_DATA_DIRECTORY = path.resolve(process.env.DATA_DIRECTORY || DIRECTORY_PATH);
const SUBSCRIBERS_FILE = path.join(AUDIT_DATA_DIRECTORY, 'secondBotSubscribers.json');
const LEGACY_SUBSCRIBERS_FILE = path.resolve(DIRECTORY_PATH, 'secondBotSubscribers.json');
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

// The audit bot has its own live-constant provider. Keep numeric conversion
// explicit here instead of relying on an undeclared getRuntimeNumber symbol.
const getRuntimeNumber = (key, fallback = DEFAULT_VALUES[key]) => {
    const value = Number(getRuntimeConstant(key, fallback));
    return Number.isFinite(value) ? value : fallback;
};

const subscribers = {};
const chatQueues = new Map();

let bot = null;
const globalSendLimiter = createGlobalSendLimiter({
    getGapSeconds: () => getRuntimeNumber('auditBotGlobalSendGapSeconds'),
    delay,
    millisecondsPerSecond: TIME_UNITS.MILLISECONDS_PER_SECOND
});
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

    setImmediate(() => {
        bot.getMe()
            .then(info => console.log(`[audit-bot] Telegram API доступен: @${info.username || 'unknown'} (id ${info.id}).`))
            .catch(error => console.error('[audit-bot] Не удалось проверить TOKEN_2 через getMe:', error.message));
    });
} else {
    console.error('TOKEN_2 не задан в .env. Второй бот аудита отключён.');
}

const readSubscribers = () => {
    try {
        fs.mkdirSync(AUDIT_DATA_DIRECTORY, { recursive: true });

        // Older versions always stored subscribers under ./data. If DATA_DIRECTORY
        // has since been customized, migrate the existing subscription state once.
        if (
            path.resolve(SUBSCRIBERS_FILE) !== LEGACY_SUBSCRIBERS_FILE &&
            !fs.existsSync(SUBSCRIBERS_FILE) &&
            fs.existsSync(LEGACY_SUBSCRIBERS_FILE)
        ) {
            fs.copyFileSync(LEGACY_SUBSCRIBERS_FILE, SUBSCRIBERS_FILE);
            console.log('[audit-bot] Перенёс список подписчиков в DATA_DIRECTORY.');
        }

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
        fs.mkdirSync(AUDIT_DATA_DIRECTORY, { recursive: true });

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

const sendGloballyLimited = task => globalSendLimiter.run(task);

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

const { sendAuditAd } = createAuditBotDelivery({
    getBot: () => bot,
    getRuntimeNumber,
    getAdTelegramPhoto,
    sendPhotoWithRetry,
    sendGloballyLimited,
    details,
    logger: console
});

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

    let sentCount = 0;
    let failedCount = 0;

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
            sentCount++;
        } catch (error) {
            failedCount++;
            console.error(
                `[audit-bot] Не удалось отправить объявление пользователю ${chatId} (${ads[i]?.link || ads[i]?.title || 'без ID'}):`,
                error && error.stack ? error.stack : error
            );
        } finally {
            lastChatSendTime.set(String(chatId), Date.now());
        }
    }

    if (failedCount > 0) {
        console.error(`[audit-bot] Пачка для ${chatId} завершена: успешно ${sentCount}, ошибок ${failedCount}, всего ${ads.length}.`);
    } else {
        console.log(`[audit-bot] Пачка для ${chatId} отправлена: ${sentCount}/${ads.length}.`);
    }
    return failedCount === 0;
};

const sendAuditBatch = (chatId, ads) => {
    if (maintenancePaused) {
        console.warn(`[audit-bot] Пачка для чата ${chatId} пропущена: выполняется обслуживание.`);
        return Promise.resolve(false);
    }
    if (!bot) {
        console.error('[audit-bot] Невозможно отправить объявления: TOKEN_2 не задан или бот не создан.');
        return Promise.resolve(false);
    }
    if (!Array.isArray(ads) || ads.length === 0) return Promise.resolve(false);

    const subscriber = getSubscriber(chatId);
    if (!subscriber) {
        console.warn(`[audit-bot] Чат ${chatId} не подключён: пользователь должен открыть второй бот и нажать /start.`);
        return Promise.resolve(false);
    }
    if (!subscriber.enabled) {
        console.warn(`[audit-bot] Отправка для чата ${chatId} отключена пользователем или администратором.`);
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
    await globalSendLimiter.waitForIdle();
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