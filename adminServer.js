'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const readline = require('readline');
const { promisify } = require('util');
const { createBackup, restoreBackup } = require('./backup');
const SOURCE_CONSTANTS = require('./constants');
const { setRuntimeConstantsProvider } = require('./runtimeConstants');
const scrypt = promisify(crypto.scrypt);

const CONSTANT_DEFINITIONS = SOURCE_CONSTANTS.RUNTIME_CONSTANT_DEFINITIONS;
const { HTTP_STATUS, TIME_UNITS, FILE_SIZE_UNITS, ADMIN_SECURITY_LIMITS, ZIP_FORMAT_CONSTANTS } = SOURCE_CONSTANTS;
const READONLY_CONSTANTS = Object.freeze([
    ['API_PAGES_1_4', 'Kufar API: первая страница поиска'],
    ['API_PAGE_TEMPLATE', 'Kufar API: шаблон следующих страниц'],
    ['ADDITIONAL_PAGES_FOR_LOAD', 'Количество дополнительных страниц Kufar'],
    ['CONCURRENCY', 'Параллельность загрузки подробностей Kufar'],
    ['REGUEST_INTERVAL_START', 'Минимальный интервал запросов Kufar (мс)'],
    ['REGUEST_INTERVAL_END', 'Максимальный интервал запросов Kufar (мс)'],
    ['EMPTY_IMAGE_URL', 'URL изображения-заглушки'],
    ['IMAGE_ENDPOINT', 'Kufar CDN изображений'],
    ['DIRECTORY_PATH', 'Каталог данных'],
    ['OWNER_ID', 'Telegram ID владельца'],
    ['CHECK_BAN_TIMEOUT', 'Исходный интервал проверки блокировок (заменён runtime-параметром)'],
    ['STEP_FOR_BANS', 'Исходный множитель штрафных блокировок (заменён runtime-параметром)'],
    ['LIMIT_MINUTES_FIRST_BAN', 'Исходная длительность блокировки (заменена runtime-параметром)'],
    ['LIMIT_ALARMS_IN_MINUTE', 'Исходный порог антиспама (заменён runtime-параметром)'],
    ['ADDITIONAL_PAGES_FOR_LOAD', 'Количество страниц Kufar — защищённый параметр'],
    ['COMMANDS_ARR', 'Список команд старого интерфейса'],
    ['COMMANDS_STR', 'Описание команд старого интерфейса'],
    ['NOT_EXIST', 'Стоп-слова парсера описаний'],
    ['EMOJIES', 'Список эмодзи уведомлений'],
    ['OPTIONS_FOR_DATE', 'Формат отображения дат'],
    ['HTTP_STATUS', 'HTTP-коды статусов протокола (неизменяемые)'],
    ['TIME_UNITS', 'Коэффициенты единиц времени (неизменяемые)'],
    ['FILE_SIZE_UNITS', 'Коэффициенты единиц объёма данных (неизменяемые)'],
    ['FILTER_WIZARD_TOTAL_STEPS', 'Фиксированное число шагов мастера фильтра'],
    ['FILTER_CATEGORY_EDIT_TOTAL_STEPS', 'Фиксированное число шагов выбора категории'],
    ['DEFAULT_HTTP_PORT', 'Порт приложения по умолчанию'],
    ['KUFAR_PRICE_MINOR_UNITS_PER_MAJOR', 'Коэффициент единиц цены API Kufar (формат источника)'],
    ['KUFAR_MONITORING_LOOP_INTERVAL_MS', 'Интервал цикла мониторинга Kufar (защищён от изменения)'],
    ['KUFAR_CATEGORY_GROUP_DIVISOR', 'Делитель группировки ID категорий Kufar'],
    ['ZIP_FORMAT_CONSTANTS', 'Размеры и подписи полей формата ZIP (неизменяемый протокол)'],
    ['ADMIN_SECURITY_LIMITS', 'Параметры криптографической политики и длин учётных данных'],
    ['KUFAR_TAXONOMY_IDS', 'Идентификаторы категорий, областей и городов Kufar (защищённые данные API)'],
    ['NETWORK_FETCH_RETRY_DELAY_MS', 'Пауза повторного запроса данных Kufar при сетевой ошибке'],
    ['REPORT_SECURITY_CONSTANTS', 'Длины и форматы случайных идентификаторов AI-отчётов'],
    ['TEXT_ENCODING_CONSTANTS', 'Байтовые маркеры текстового формата'],
    ['DISPLAY_CONSTANTS', 'Фиксированные единицы форматирования отчётов'],
    ['TELEGRAM_PROTOCOL_LIMITS', 'Технические ограничения Telegram Bot API']
].filter(([key], index, all) => all.findIndex(item => item[0] === key) === index).map(([key, label]) => ({
    key,
    label,
    type: typeof SOURCE_CONSTANTS[key] === 'string' ? 'text' : 'json',
    value: key === 'ADMIN_SECURITY_LIMITS'
        ? { ...ADMIN_SECURITY_LIMITS, USERNAME_PATTERN: ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.source }
        : SOURCE_CONSTANTS[key],
    editable: false,
    section: 'Защищённые технические константы'
})));

const DEFAULT_PERMISSIONS = Object.freeze({ aiAllowed: true, auditAllowed: true, aiReportAllowed: false, blocked: false });
const safeJson = (value, status = HTTP_STATUS.OK) => ({ status, body: value });
const randomToken = bytes => crypto.randomBytes(bytes).toString('base64url');
const hashPassword = async password => {
    const salt = crypto.randomBytes(ADMIN_SECURITY_LIMITS.PASSWORD_SALT_BYTES);
    const hash = await scrypt(String(password), salt, ADMIN_SECURITY_LIMITS.PASSWORD_HASH_BYTES);
    return { salt: salt.toString('hex'), hash: Buffer.from(hash).toString('hex') };
};
const verifyPassword = async (password, record) => {
    if (!record || !record.salt || !record.hash) return false;
    const expected = Buffer.from(record.hash, 'hex');
    const actual = Buffer.from(await scrypt(String(password), Buffer.from(record.salt, 'hex'), expected.length));
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

function createAdminServer(options = {}) {
    const dataDirectory = path.resolve(options.dataDirectory || path.join(__dirname, 'data'));
    const publicDirectory = path.join(__dirname, 'public');
    const accountsPath = path.join(dataDirectory, 'admin-accounts.json');
    const permissionsPath = path.join(dataDirectory, 'user-permissions.json');
    const constantsPath = path.join(dataDirectory, 'runtime-constants.json');
    const messagesPath = path.join(dataDirectory, 'admin-messages.jsonl');
    const metricsPath = path.join(dataDirectory, 'system-metrics.jsonl');
    const sessions = new Map();
    const loginAttempts = new Map();
    let accounts = [];
    let permissions = {};
    let runtimeConstants = {};
    let ready = Promise.resolve();
    const runtimeNumber = (key, fallback = CONSTANT_DEFINITIONS[key]?.default) => Number(runtimeConstants[key] ?? fallback);
    const runtimeMilliseconds = (key, multiplier) => runtimeNumber(key) * multiplier;

    fs.mkdirSync(dataDirectory, { recursive: true });
    const loadedAccounts = readJson(accountsPath, []);
    const loadedPermissions = readJson(permissionsPath, {});
    const loadedConstants = readJson(constantsPath, {});
    accounts = Array.isArray(loadedAccounts) ? loadedAccounts.filter(item => item && typeof item.username === 'string' && ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.test(item.username) && ['owner', 'admin'].includes(item.role) && item.password && new RegExp(`^[a-f0-9]{${ADMIN_SECURITY_LIMITS.PASSWORD_SALT_HEX_LENGTH}}$`, 'i').test(String(item.password.salt || '')) && new RegExp(`^[a-f0-9]{${ADMIN_SECURITY_LIMITS.PASSWORD_HASH_HEX_LENGTH}}$`, 'i').test(String(item.password.hash || ''))) : [];
    permissions = loadedPermissions && typeof loadedPermissions === 'object' && !Array.isArray(loadedPermissions) ? loadedPermissions : {};
    runtimeConstants = { ...defaultConstants(), ...(loadedConstants && typeof loadedConstants === 'object' && !Array.isArray(loadedConstants) ? loadedConstants : {}) };
    for (const [key, definition] of Object.entries(CONSTANT_DEFINITIONS)) {
        const value = runtimeConstants[key];
        runtimeConstants[key] = definition.type === 'boolean' ? Boolean(value) : (Number.isFinite(Number(value)) && (definition.type !== 'integer' || Number.isInteger(Number(value))) && Number(value) >= definition.min && Number(value) <= definition.max ? Number(value) : definition.default);
    }

    const saveJsonAtomic = async (filePath, value) => {
        const temp = `${filePath}.tmp-${process.pid}-${randomToken(5)}`;
        await fs.promises.writeFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
        await fs.promises.rename(temp, filePath);
    };

    const persistAccounts = () => saveJsonAtomic(accountsPath, accounts);
    const persistPermissions = () => saveJsonAtomic(permissionsPath, permissions);
    const persistConstants = () => saveJsonAtomic(constantsPath, runtimeConstants);
    setRuntimeConstantsProvider(() => ({ ...runtimeConstants }));

    async function storeBackupArchive(backup) {
        const backupDirectory = path.join(dataDirectory, 'backups');
        await fs.promises.mkdir(backupDirectory, { recursive: true, mode: 0o700 });
        const filename = path.basename(backup.filename);
        if (!filename.endsWith('.zip') || filename.includes('..')) throw new Error('Недопустимое имя файла резервной копии.');
        const destination = path.join(backupDirectory, filename);
        const temporary = `${destination}.tmp-${process.pid}-${randomToken(5)}`;
        await fs.promises.writeFile(temporary, backup.buffer, { flag: 'wx', mode: 0o600 });
        await fs.promises.rename(temporary, destination);

        const archives = [];
        for (const entry of await fs.promises.readdir(backupDirectory, { withFileTypes: true }).catch(() => [])) {
            if (!entry.isFile() || !entry.name.endsWith('.zip')) continue;
            const fullPath = path.join(backupDirectory, entry.name);
            const stat = await fs.promises.stat(fullPath).catch(() => null);
            if (stat) archives.push({ fullPath, mtime: stat.mtimeMs });
        }
        archives.sort((a, b) => b.mtime - a.mtime);
        await Promise.all(archives.slice(runtimeNumber('adminBackupRetentionCount')).map(item => fs.promises.rm(item.fullPath, { force: true })));
        return destination;
    }

    function readJson(filePath, fallback) {
        try {
            if (!fs.existsSync(filePath)) return fallback;
            const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            return parsed && typeof parsed === 'object' ? parsed : fallback;
        } catch (error) {
            console.error(`[admin] Cannot read ${path.basename(filePath)}:`, error.message);
            return fallback;
        }
    }

    function defaultConstants() {
        return Object.fromEntries(Object.entries(CONSTANT_DEFINITIONS).map(([key, definition]) => [key, definition.default]));
    }

    async function ensureBootstrapAccount() {
        if (accounts.some(item => item.role === 'owner')) return;
        const username = String(process.env.ADMIN_USERNAME || 'админ').trim();
        const configuredPassword = process.env.ADMIN_PASSWORD;
        const password = String(configuredPassword || 'admin');
        if (!ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.test(username)) {
            throw new Error(`ADMIN_USERNAME должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_USERNAME_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_USERNAME_LENGTH} букв, цифр или символов _ . -.`);
        }
        if (configuredPassword && (password.length < ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH || password.length > ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH)) {
            throw new Error(`ADMIN_PASSWORD должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH} символов.`);
        }
        accounts.push({
            username,
            role: 'owner',
            password: await hashPassword(password),
            createdAt: new Date().toISOString(),
            mustChangePassword: !process.env.ADMIN_PASSWORD
        });
        await persistAccounts();
        if (!process.env.ADMIN_PASSWORD) {
            console.warn('[admin] Created bootstrap account. Change the initial password immediately at /admin.');
        }
    }

    function currentUser(req) {
        const cookie = String(req.headers.cookie || '');
        const raw = cookie.split(';').map(part => part.trim()).find(part => part.startsWith('kn_session='));
        if (!raw) return null;
        const token = raw.slice('kn_session='.length);
        const session = sessions.get(token);
        if (!session) return null;
        if (session.expiresAt <= Date.now()) {
            sessions.delete(token);
            return null;
        }
        session.expiresAt = Date.now() + runtimeMilliseconds('adminSessionTtlHours', TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MINUTES_PER_HOUR * TIME_UNITS.MILLISECONDS_PER_SECOND);
        return { ...session, token };
    }

    function send(res, status, body, headers = {}) {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
        res.end(JSON.stringify(body));
    }

    function sendFile(res, filePath, contentType) {
        try {
            const body = fs.readFileSync(filePath);
            res.writeHead(HTTP_STATUS.OK, { 'Content-Type': contentType, 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
            res.end(body);
        } catch (_) {
            res.writeHead(HTTP_STATUS.NOT_FOUND, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not found');
        }
    }

    function readBody(req, maxBytes = runtimeNumber('adminMaxJsonBodyMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE) {
        return new Promise((resolve, reject) => {
            const chunks = [];
            let size = 0;
            req.on('data', chunk => {
                size += chunk.length;
                if (size > maxBytes) {
                    reject(Object.assign(new Error('Размер запроса превышает допустимый лимит.'), { status: HTTP_STATUS.PAYLOAD_TOO_LARGE }));
                    req.destroy();
                    return;
                }
                chunks.push(chunk);
            });
            req.on('end', () => resolve(Buffer.concat(chunks)));
            req.on('error', reject);
        });
    }

    async function readJsonBody(req) {
        const buffer = await readBody(req);
        if (!buffer.length) return {};
        try { return JSON.parse(buffer.toString('utf8')); }
        catch (_) { throw Object.assign(new Error('Некорректный JSON в теле запроса.'), { status: HTTP_STATUS.BAD_REQUEST }); }
    }

    function appendMessage(record) {
        const line = `${JSON.stringify({ id: crypto.randomUUID(), timestamp: new Date().toISOString(), ...record })}\n`;
        fs.appendFileSync(messagesPath, line, { encoding: 'utf8', mode: 0o600 });
    }

    async function readMessageThreads() {
        if (!fs.existsSync(messagesPath)) return [];
        const threads = new Map();
        const input = fs.createReadStream(messagesPath, { encoding: 'utf8' });
        const lines = readline.createInterface({ input, crlfDelay: Infinity });
        for await (const line of lines) {
            if (!line) continue;
            try {
                const message = JSON.parse(line);
                const chatId = String(message.chatId || '');
                if (!/^-?\d+$/.test(chatId)) continue;
                if (!threads.has(chatId)) threads.set(chatId, { chatId, count: 0, lastMessage: null, messages: [] });
                const thread = threads.get(chatId);
                thread.count++;
                thread.lastMessage = message;
                thread.messages.push(message);
                if (thread.messages.length > runtimeNumber('maxAdminConversationPreviewMessages')) thread.messages.shift();
            } catch (_) { /* Ignore incomplete JSONL lines. */ }
        }
        return [...threads.values()].sort((a, b) => String(b.lastMessage?.timestamp || '').localeCompare(String(a.lastMessage?.timestamp || '')));
    }

    async function readConversation(chatId, limit = runtimeNumber('maxAdminConversationHistoryMessages')) {
        if (!fs.existsSync(messagesPath)) return [];
        const messages = [];
        const input = fs.createReadStream(messagesPath, { encoding: 'utf8' });
        const lines = readline.createInterface({ input, crlfDelay: Infinity });
        for await (const line of lines) {
            if (!line) continue;
            try {
                const message = JSON.parse(line);
                if (String(message.chatId) !== String(chatId)) continue;
                messages.push(message);
                if (messages.length > limit) messages.shift();
            } catch (_) { /* Ignore incomplete JSONL lines. */ }
        }
        return messages;
    }

    async function clearConversation(chatId) {
        if (!fs.existsSync(messagesPath)) return 0;
        const temporaryPath = `${messagesPath}.compact-${process.pid}-${randomToken(6)}`;
        const input = fs.createReadStream(messagesPath, { encoding: 'utf8' });
        const lines = readline.createInterface({ input, crlfDelay: Infinity });
        const output = fs.createWriteStream(temporaryPath, { encoding: 'utf8', mode: 0o600 });
        let removed = 0;
        try {
            for await (const line of lines) {
                if (!line) continue;
                let keep = true;
                try {
                    const message = JSON.parse(line);
                    if (String(message.chatId) === String(chatId)) {
                        keep = false;
                        removed++;
                    }
                } catch (_) { /* Preserve malformed lines for forensic inspection. */ }
                if (keep && !output.write(`${line}\n`)) {
                    await new Promise((resolve, reject) => {
                        output.once('drain', resolve);
                        output.once('error', reject);
                    });
                }
            }
            await new Promise((resolve, reject) => {
                output.once('error', reject);
                output.end(resolve);
            });
            await fs.promises.rename(temporaryPath, messagesPath);
            return removed;
        } catch (error) {
            output.destroy();
            await fs.promises.rm(temporaryPath, { force: true }).catch(() => {});
            throw error;
        }
    }

    function getPermissions(chatId) {
        const raw = permissions[String(chatId)] && typeof permissions[String(chatId)] === 'object' ? permissions[String(chatId)] : {};
        return Object.fromEntries(Object.entries(DEFAULT_PERMISSIONS).map(([field, fallback]) => [field, typeof raw[field] === 'boolean' ? raw[field] : fallback]));
    }

    async function getDirectorySize(directory) {
        let total = 0;
        async function walk(current) {
            const entries = await fs.promises.readdir(current, { withFileTypes: true }).catch(() => []);
            for (const entry of entries) {
                const target = path.join(current, entry.name);
                if (entry.isDirectory()) await walk(target);
                else if (entry.isFile()) {
                    const stat = await fs.promises.stat(target).catch(() => null);
                    if (stat) total += stat.size;
                }
            }
        }
        await walk(directory);
        return total;
    }

    async function getSystemSnapshot() {
        const mem = process.memoryUsage();
        const statfs = await fs.promises.statfs(dataDirectory).catch(() => null);
        const dataSize = await getDirectorySize(dataDirectory);
        const totalDisk = statfs ? Number(statfs.blocks) * Number(statfs.bsize) : null;
        const freeDisk = statfs ? Number(statfs.bavail) * Number(statfs.bsize) : null;
        return {
            timestamp: new Date().toISOString(),
            node: process.version,
            platform: `${os.type()} ${os.release()} (${os.arch()})`,
            hostname: os.hostname(),
            pid: process.pid,
            processUptimeSeconds: process.uptime(),
            systemUptimeSeconds: os.uptime(),
            cpuCount: os.cpus().length,
            loadAverage: os.loadavg(),
            memory: { rss: mem.rss, heapTotal: mem.heapTotal, heapUsed: mem.heapUsed, external: mem.external, systemTotal: os.totalmem(), systemFree: os.freemem() },
            disk: { dataSize, total: totalDisk, free: freeDisk }
        };
    }

    async function getWeeklyLogs() {
        if (!fs.existsSync(metricsPath)) return [];
        const cutoff = Date.now() - runtimeMilliseconds('systemMetricsRetentionDays', TIME_UNITS.HOURS_PER_DAY * TIME_UNITS.MINUTES_PER_HOUR * TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MILLISECONDS_PER_SECOND);
        const records = [];
        const input = fs.createReadStream(metricsPath, { encoding: 'utf8' });
        const lines = readline.createInterface({ input, crlfDelay: Infinity });
        for await (const line of lines) {
            if (!line) continue;
            try {
                const item = JSON.parse(line);
                const time = Date.parse(item.timestamp);
                if (Number.isFinite(time) && time >= cutoff) records.push(item);
            } catch (_) { /* Ignore malformed/truncated samples. */ }
        }
        const buckets = new Map();
        for (const item of records) {
            const hour = new Date(item.timestamp);
            hour.setMinutes(0, 0, 0);
            const key = hour.toISOString();
            if (!buckets.has(key)) buckets.set(key, { timestamp: key, samples: 0, memoryRss: 0, memoryHeap: 0, freeMemory: 0, load1: 0, networkFailures: 0, lastNetworkErrors: 0 });
            const bucket = buckets.get(key);
            bucket.samples++;
            bucket.memoryRss += Number(item.memory && item.memory.rss || 0);
            bucket.memoryHeap += Number(item.memory && item.memory.heapUsed || 0);
            bucket.freeMemory += Number(item.freeMemory || 0);
            bucket.load1 += Number(Array.isArray(item.load) ? item.load[0] : 0);
            bucket.lastNetworkErrors = Math.max(bucket.lastNetworkErrors, Number(item.networkErrorsLastHour || 0));
            if (item.type === 'network-error') bucket.networkFailures += Math.max(1, Number(item.details && item.details.occurrences || 1));
        }
        return [...buckets.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map(bucket => ({
            ...bucket,
            memoryRss: Math.round(bucket.memoryRss / bucket.samples),
            memoryHeap: Math.round(bucket.memoryHeap / bucket.samples),
            freeMemory: Math.round(bucket.freeMemory / bucket.samples),
            load1: Number((bucket.load1 / bucket.samples).toFixed(2))
        }));
    }

    function sanitizeUser(id, user) {
        const keys = Array.isArray(user.aiApiKeys) ? user.aiApiKeys : user.aiApiKey ? [user.aiApiKey] : [];
        const profile = user.profile || {};
        const perms = getPermissions(id);
        return {
            id: String(id),
            name: profile.firstName || profile.username || `Пользователь ${id}`,
            username: profile.username || '',
            filtersCount: Array.isArray(user.filters) ? user.filters.length : 0,
            filters: (user.filters || []).map((filter, index) => ({ ...filter, index })),
            aiCustomPrompt: String(user.aiCustomPrompt || ''),
            monitoring: user.statusText === (user.statusesTxtObj && user.statusesTxtObj.monitoringOn),
            aiEnabled: Boolean(user.aiFilterEnabled),
            aiAutoDisabled: Boolean(user.aiAutoDisabled),
            aiTokensCount: keys.length,
            aiTokenNames: Array.isArray(user.aiApiKeyNames) ? user.aiApiKeyNames : [],
            aiPromptConfigured: Boolean(user.aiCustomPrompt),
            ban: Boolean(user.ban),
            banUntil: user.lastTimeBan || null,
            createdAt: user.createdAt || null,
            permissions: perms,
            aiSendRejected: Boolean(user.aiSendRejected),
            aiShowExplanations: Boolean(user.aiShowExplanations),
            aiPhotoCheckEnabled: Boolean(user.aiPhotoCheckEnabled),
            aiContractPriceSoundEnabled: user.aiContractPriceSoundEnabled !== false
        };
    }

    function getUserRecord(chatId) {
        return typeof options.getUser === 'function' ? options.getUser(String(chatId)) : null;
    }

    function isSecureRequest(req) {
        const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
        const cfVisitor = String(req.headers['cf-visitor'] || '').toLowerCase();
        if (forwardedProto === 'https' || cfVisitor.includes('https') || Boolean(req.socket.encrypted)) return true;

        // Cloudflare Tunnel may proxy HTTPS to a local HTTP origin. When proxy
        // headers are absent, infer HTTPS only for the configured public host;
        // never force Secure cookies on localhost or a direct HTTP address.
        const configuredBase = String(process.env.PUBLIC_BASE_URL || process.env.ADMIN_URL || '').trim();
        try {
            const configuredUrl = new URL(configuredBase);
            const requestHost = String(req.headers.host || '').toLowerCase();
            return configuredUrl.protocol === 'https:' && configuredUrl.host.toLowerCase() === requestHost;
        } catch (_) {
            return false;
        }
    }

    async function handleApi(req, res, url) {
        await ready;
        const method = req.method || 'GET';
        const pathname = url.pathname;
        const session = currentUser(req);

        if (pathname === '/api/admin/login-info' && method === 'GET') {
            const owner = accounts.find(item => item.role === 'owner');
            const configuredUsername = String(process.env.ADMIN_USERNAME || '').trim();
            return send(res, HTTP_STATUS.OK, {
                ownerExists: Boolean(owner),
                storedOwnerUsername: owner ? owner.username : null,
                configuredUsername: configuredUsername || null,
                adminToastDurationMs: runtimeNumber('adminToastDurationMs'),
                timeUnits: TIME_UNITS,
                fileSizeUnits: FILE_SIZE_UNITS,
                configuredUsernameMatchesStoredOwner: Boolean(owner && configuredUsername && owner.username.toLowerCase() === configuredUsername.toLowerCase()),
                configuredPasswordPresent: Boolean(process.env.ADMIN_PASSWORD),
                configuredCredentialsMatchStoredOwner: Boolean(
                    owner && configuredUsername && process.env.ADMIN_PASSWORD &&
                    owner.username.toLowerCase() === configuredUsername.toLowerCase() &&
                    await verifyPassword(process.env.ADMIN_PASSWORD, owner.password)
                ),
                accountStorePath: path.relative(process.cwd(), accountsPath).split(path.sep).join('/'),
                requestHost: String(req.headers.host || ''),
                forwardedProto: String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase(),
                cookieSecureForCurrentRequest: isSecureRequest(req)
            });
        }

        if (pathname === '/api/admin/login' && method === 'POST') {
            const ip = String(req.socket.remoteAddress || 'unknown');
            const now = Date.now();
            const attempts = (loginAttempts.get(ip) || []).filter(time => time > now - runtimeMilliseconds('adminLoginWindowMinutes', TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MILLISECONDS_PER_SECOND));
            if (attempts.length >= runtimeNumber('adminLoginMaxAttempts')) return send(res, HTTP_STATUS.TOO_MANY_REQUESTS, { error: 'Слишком много попыток входа. Попробуйте позже.' });
            const body = await readJsonBody(req);
            const username = String(body.username || '').trim();
            const password = String(body.password || '');
            const account = accounts.find(item => item.username.toLowerCase() === username.toLowerCase());
            if (!account || !(await verifyPassword(password, account.password))) {
                attempts.push(now);
                loginAttempts.set(ip, attempts);
                const submittedEnvCredentials = Boolean(
                    process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD &&
                    username.toLowerCase() === String(process.env.ADMIN_USERNAME).trim().toLowerCase() &&
                    password === process.env.ADMIN_PASSWORD
                );
                const owner = accounts.find(item => item.role === 'owner');
                const staleEnvCredentials = submittedEnvCredentials && Boolean(owner) &&
                    !(owner.username.toLowerCase() === String(process.env.ADMIN_USERNAME).trim().toLowerCase() &&
                    await verifyPassword(process.env.ADMIN_PASSWORD, owner.password));
                return send(res, HTTP_STATUS.UNAUTHORIZED, staleEnvCredentials
                    ? { code: 'ADMIN_CREDENTIALS_STALE', error: 'Данные из .env верны, но не синхронизированы с сохранённой учётной записью. Выполните локальный сброс пароля.' }
                    : { code: 'INVALID_CREDENTIALS', error: 'Неверный логин или пароль.' });
            }
            loginAttempts.delete(ip);
            for (const [token, item] of sessions.entries()) if (item.expiresAt <= now) sessions.delete(token);
            const token = randomToken(ADMIN_SECURITY_LIMITS.SESSION_TOKEN_BYTES);
            const csrf = randomToken(ADMIN_SECURITY_LIMITS.CSRF_TOKEN_BYTES);
            const newSession = { username: account.username, role: account.role, csrf, expiresAt: now + runtimeMilliseconds('adminSessionTtlHours', TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MINUTES_PER_HOUR * TIME_UNITS.MILLISECONDS_PER_SECOND) };
            sessions.set(token, newSession);
            const secure = isSecureRequest(req);
            const cookie = `kn_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(runtimeMilliseconds('adminSessionTtlHours', TIME_UNITS.SECONDS_PER_MINUTE * TIME_UNITS.MINUTES_PER_HOUR * TIME_UNITS.MILLISECONDS_PER_SECOND) / TIME_UNITS.MILLISECONDS_PER_SECOND)}${secure ? '; Secure' : ''}`;
            return send(res, HTTP_STATUS.OK, { username: account.username, role: account.role, csrf, mustChangePassword: Boolean(account.mustChangePassword) }, {
                'Set-Cookie': cookie,
                'Pragma': 'no-cache',
                'Vary': 'Cookie'
            });
        }

        if (pathname === '/api/admin/logout' && method === 'POST') {
            if (session) sessions.delete(session.token);
            return send(res, HTTP_STATUS.OK, { ok: true }, { 'Set-Cookie': 'kn_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
        }

        if (!session) return send(res, HTTP_STATUS.UNAUTHORIZED, { error: 'Требуется авторизация.' });
        if (method !== 'GET' && method !== 'HEAD') {
            const csrf = String(req.headers['x-csrf-token'] || '');
            if (!csrf || csrf !== session.csrf) return send(res, HTTP_STATUS.FORBIDDEN, { error: 'Проверка CSRF не пройдена. Обновите страницу.' });
        }

        const sessionAccount = accounts.find(item => item.username === session.username);
        if (!sessionAccount) {
            sessions.delete(session.token);
            return send(res, HTTP_STATUS.UNAUTHORIZED, { error: 'Учётная запись больше не существует. Войдите снова.' });
        }
        const passwordChangePaths = new Set(['/api/admin/me', '/api/admin/change-password']);
        if (sessionAccount.mustChangePassword && !passwordChangePaths.has(pathname)) {
            return send(res, HTTP_STATUS.FORBIDDEN, { error: 'Сначала смените начальный пароль в профиле администратора.' });
        }

        if (pathname === '/api/admin/me' && method === 'GET') {
            const account = sessionAccount;
            return send(res, HTTP_STATUS.OK, { username: session.username, role: session.role, csrf: session.csrf, mustChangePassword: Boolean(account && account.mustChangePassword) });
        }

        if (pathname === '/api/admin/change-password' && method === 'POST') {
            const body = await readJsonBody(req);
            const current = String(body.currentPassword || '');
            const next = String(body.newPassword || '');
            if (next.length < ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH || next.length > ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Новый пароль должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH} символов.` });
            const account = accounts.find(item => item.username === session.username);
            if (!account || !(await verifyPassword(current, account.password))) return send(res, HTTP_STATUS.UNAUTHORIZED, { error: 'Текущий пароль указан неверно.' });
            account.password = await hashPassword(next);
            account.mustChangePassword = false;
            await persistAccounts();
            for (const [token, item] of sessions.entries()) if (item.username === session.username) sessions.delete(token);
            return send(res, HTTP_STATUS.OK, { ok: true }, { 'Set-Cookie': 'kn_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
        }

        if (pathname === '/api/admin/system' && method === 'GET') return send(res, HTTP_STATUS.OK, await getSystemSnapshot());
        if (pathname === '/api/admin/logs' && method === 'GET') return send(res, HTTP_STATUS.OK, await getWeeklyLogs());

        if (pathname === '/api/admin/users' && method === 'GET') {
            const users = options.getUsers ? options.getUsers() : [];
            return send(res, HTTP_STATUS.OK, users.map(item => sanitizeUser(item.id, item.user)));
        }

        const userMatch = pathname.match(/^\/api\/admin\/users\/(-?\d+)(?:\/(message|access|block|clear|config))?$/);
        if (userMatch) {
            const chatId = userMatch[1];
            const action = userMatch[2] || '';
            const user = getUserRecord(chatId);
            if (!user) return send(res, HTTP_STATUS.NOT_FOUND, { error: 'Пользователь не найден.' });
            if (!action && method === 'GET') return send(res, HTTP_STATUS.OK, sanitizeUser(chatId, user));

            if (action === 'config' && method === 'PATCH') {
                const body = await readJsonBody(req);
                const currentConstants = runtimeConstants;
                if (Object.prototype.hasOwnProperty.call(body, 'filters')) {
                    if (!Array.isArray(body.filters) || body.filters.length > Number(currentConstants.maxFiltersPerUser || CONSTANT_DEFINITIONS.maxFiltersPerUser.default)) {
                        return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Список фильтров должен содержать не более ${Number(currentConstants.maxFiltersPerUser || CONSTANT_DEFINITIONS.maxFiltersPerUser.default)} элементов.` });
                    }
                    const normalised = [];
                    for (const [index, raw] of body.filters.entries()) {
                        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Фильтр ${index + 1} имеет неверный формат.` });
                        const minPrice = Number(raw.minPrice);
                        const maxPrice = Number(raw.maxPrice);
                        if (!Number.isSafeInteger(minPrice) || !Number.isSafeInteger(maxPrice) || minPrice < 0 || maxPrice < minPrice || maxPrice <= 0) {
                            return send(res, HTTP_STATUS.BAD_REQUEST, { error: `У фильтра ${index + 1} некорректный диапазон цены.` });
                        }
                        const stringFields = ['name', 'categoryTxt', 'placeTxt', 'tags', 'excludeTags'];
                        const filter = { minPrice, maxPrice };
                        for (const field of stringFields) {
                            if (raw[field] !== undefined && typeof raw[field] !== 'string') return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Поле ${field} в фильтре ${index + 1} должно быть текстом.` });
                            if (typeof raw[field] === 'string') filter[field] = raw[field].slice(0, field === 'tags' || field === 'excludeTags' ? runtimeNumber('maxFilterWordsLength') : runtimeNumber('maxFilterNameLength') * 2);
                        }
                        for (const field of ['category', 'subCategory', 'state', 'town']) {
                            if (raw[field] !== undefined && !['string', 'number'].includes(typeof raw[field])) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Поле ${field} в фильтре ${index + 1} имеет неверный тип.` });
                            if (raw[field] !== undefined) filter[field] = raw[field];
                        }
                        normalised.push(filter);
                    }
                    user.filters = normalised;
                    if (!normalised.length) {
                        user.statusText = user.statusesTxtObj.monitoringOff;
                        user.timeOfExecution = '-';
                    }
                }
                if (Object.prototype.hasOwnProperty.call(body, 'aiCustomPrompt')) {
                    if (typeof body.aiCustomPrompt !== 'string' || body.aiCustomPrompt.length > runtimeNumber('maxPromptCharacters')) return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Промпт должен быть текстом в пределах настроенного ограничения длины.' });
                    user.aiCustomPrompt = body.aiCustomPrompt.trim();
                    if (!user.aiCustomPrompt) user.aiFilterEnabled = false;
                }
                for (const field of ['aiSendRejected', 'aiShowExplanations', 'aiPhotoCheckEnabled', 'aiContractPriceSoundEnabled']) {
                    if (Object.prototype.hasOwnProperty.call(body, field)) {
                        if (typeof body[field] !== 'boolean') return send(res, HTTP_STATUS.BAD_REQUEST, { error: `${field} должен быть логическим значением.` });
                        user[field] = body[field];
                    }
                }
                if (options.saveUser) await options.saveUser(user, chatId);
                return send(res, HTTP_STATUS.OK, sanitizeUser(chatId, user));
            }

            if (action === 'message' && method === 'POST') {
                const body = await readJsonBody(req);
                const text = String(body.text || '').trim();
                if (!text || text.length > runtimeNumber('maxAdminMessageLength')) return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Сообщение должно быть непустым и не превышать настроенный лимит длины.' });
                await options.bot.sendMessage(Number(chatId), text);
                appendMessage({ chatId: String(chatId), direction: 'outgoing', sender: session.username, text });
                return send(res, HTTP_STATUS.OK, { ok: true });
            }

            if (action === 'access' && method === 'PATCH') {
                const body = await readJsonBody(req);
                const current = getPermissions(chatId);
                for (const field of ['aiAllowed', 'auditAllowed', 'aiReportAllowed', 'blocked']) {
                    if (Object.prototype.hasOwnProperty.call(body, field)) {
                        if (typeof body[field] !== 'boolean') return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Поле ${field} должно быть логическим значением.` });
                        current[field] = body[field];
                    }
                }
                permissions[chatId] = current;
                if (current.blocked) {
                    user.statusText = user.statusesTxtObj.monitoringOff;
                    user.timeOfExecution = '-';
                }
                user.adminBlocked = current.blocked;
                if (Object.prototype.hasOwnProperty.call(body, 'aiAllowed') && !current.aiAllowed) user.aiFilterEnabled = false;
                await persistPermissions();
                if (options.saveUser) await options.saveUser(user, chatId);
                if (typeof options.onPermissionChange === 'function') await options.onPermissionChange(chatId, current);
                return send(res, HTTP_STATUS.OK, current);
            }

            if (action === 'block' && method === 'POST') {
                const current = getPermissions(chatId);
                current.blocked = true;
                permissions[chatId] = current;
                user.adminBlocked = true;
                user.statusText = user.statusesTxtObj.monitoringOff;
                user.timeOfExecution = '-';
                user.arrForAlarms = [];
                await persistPermissions();
                if (typeof options.onPermissionChange === 'function') await options.onPermissionChange(chatId, current);
                else if (options.saveUser) await options.saveUser(user, chatId);
                return send(res, HTTP_STATUS.OK, { ok: true });
            }

            if (action === 'clear' && method === 'POST') {
                if (typeof options.clearUserData !== 'function') return send(res, HTTP_STATUS.NOT_IMPLEMENTED, { error: 'Очистка данных не настроена.' });
                await options.clearUserData(chatId);
                return send(res, HTTP_STATUS.OK, { ok: true });
            }
        }

        if (pathname === '/api/admin/users/bulk' && method === 'POST') {
            const body = await readJsonBody(req);
            const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String).filter(id => /^-?\d+$/.test(id)))].slice(0, runtimeNumber('maxAdminBulkUserSelection'));
            if (!ids.length) return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Не выбраны пользователи.' });
            const action = body.action;
            if (!['block', 'clear'].includes(action)) return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Неизвестное групповое действие.' });
            const changedUsers = [];
            for (const id of ids) {
                const user = getUserRecord(id);
                if (!user) continue;
                if (action === 'block') {
                    const current = getPermissions(id);
                    current.blocked = true;
                    permissions[id] = current;
                    user.adminBlocked = true;
                    user.statusText = user.statusesTxtObj.monitoringOff;
                    user.timeOfExecution = '-';
                    user.arrForAlarms = [];
                    changedUsers.push({ id, current, user });
                } else if (typeof options.clearUserData === 'function') {
                    await options.clearUserData(id);
                }
            }
            await persistPermissions();
            if (action === 'block') {
                for (const { id, current, user } of changedUsers) {
                    if (typeof options.onPermissionChange === 'function') await options.onPermissionChange(id, current);
                    else if (options.saveUser) await options.saveUser(user, id);
                }
            }
            return send(res, HTTP_STATUS.OK, { processed: action === 'block' ? changedUsers.length : ids.length });
        }

        if (pathname === '/api/admin/messages' && method === 'GET') return send(res, HTTP_STATUS.OK, await readMessageThreads());
        const conversationMatch = pathname.match(/^\/api\/admin\/messages\/(-?\d+)$/);
        if (conversationMatch && method === 'GET') return send(res, HTTP_STATUS.OK, await readConversation(conversationMatch[1]));
        if (pathname === '/api/admin/messages' && method === 'POST') {
            const body = await readJsonBody(req);
            const chatId = String(body.chatId || '');
            const text = String(body.text || '').trim();
            if (!/^-?\d+$/.test(chatId) || !text || text.length > runtimeNumber('maxAdminMessageLength')) return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Укажите пользователя и сообщение в пределах лимита, заданного в константах приложения.' });
            if (!getUserRecord(chatId)) return send(res, HTTP_STATUS.NOT_FOUND, { error: 'Пользователь не найден.' });
            await options.bot.sendMessage(Number(chatId), text);
            appendMessage({ chatId, direction: 'outgoing', sender: session.username, text });
            return send(res, HTTP_STATUS.OK, { ok: true });
        }

        if (pathname === '/api/admin/admins' && method === 'GET') return send(res, HTTP_STATUS.OK, accounts.map(({ username, role, createdAt, createdBy }) => ({ username, role, createdAt, createdBy })));
        if (pathname === '/api/admin/admins' && method === 'POST') {
            if (session.role !== 'owner') return send(res, HTTP_STATUS.FORBIDDEN, { error: 'Управлять учётными записями может только главный администратор.' });
            const body = await readJsonBody(req);
            const username = String(body.username || '').trim();
            const password = String(body.password || '');
            if (!ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.test(username)) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Логин: от ${ADMIN_SECURITY_LIMITS.MIN_USERNAME_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_USERNAME_LENGTH} букв, цифр, точки, дефиса или подчёркивания.` });
            if (password.length < ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH || password.length > ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Пароль должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH} символов.` });
            if (accounts.some(item => item.username.toLowerCase() === username.toLowerCase())) return send(res, HTTP_STATUS.CONFLICT, { error: 'Такой логин уже существует.' });
            accounts.push({ username, role: 'admin', password: await hashPassword(password), createdAt: new Date().toISOString(), createdBy: session.username, mustChangePassword: false });
            await persistAccounts();
            return send(res, HTTP_STATUS.CREATED, { username, role: 'admin' });
        }
        const adminDelete = pathname.match(/^\/api\/admin\/admins\/([^/]+)$/);
        if (adminDelete && method === 'DELETE') {
            if (session.role !== 'owner') return send(res, HTTP_STATUS.FORBIDDEN, { error: 'Удалять учётные записи может только главный администратор.' });
            const username = decodeURIComponent(adminDelete[1]);
            if (username === session.username || accounts.find(item => item.username === username)?.role === 'owner') return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Нельзя удалить текущую учётную запись главного администратора.' });
            accounts = accounts.filter(item => item.username !== username);
            for (const [token, item] of sessions.entries()) if (item.username === username) sessions.delete(token);
            await persistAccounts();
            return send(res, HTTP_STATUS.OK, { ok: true });
        }

        if (pathname === '/api/admin/constants' && method === 'GET') {
            const editable = Object.entries(CONSTANT_DEFINITIONS).map(([key, def]) => ({ key, ...def, value: runtimeConstants[key], editable: true }));
            return send(res, HTTP_STATUS.OK, [...editable, ...READONLY_CONSTANTS]);
        }
        if (pathname === '/api/admin/constants' && method === 'PUT') {
            const body = await readJsonBody(req);
            const changes = body && body.values && typeof body.values === 'object' ? body.values : {};
            const next = { ...runtimeConstants };
            for (const [key, value] of Object.entries(changes)) {
                const def = CONSTANT_DEFINITIONS[key];
                if (!def) return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Изменение константы ${key} запрещено или она не существует.` });
                if (def.type === 'boolean') {
                    if (typeof value !== 'boolean') return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Для ${key} требуется логическое значение.` });
                } else if (!Number.isFinite(Number(value)) || (def.type === 'integer' && !Number.isInteger(Number(value))) || Number(value) < def.min || Number(value) > def.max) {
                    const expected = def.type === 'integer' ? 'целым числом' : 'числом';
                    return send(res, HTTP_STATUS.BAD_REQUEST, { error: `Значение ${key} должно быть ${expected} от ${def.min} до ${def.max}.` });
                }
                next[key] = def.type === 'boolean' ? value : Number(value);
            }
            runtimeConstants = next;
            await persistConstants();
            if (typeof options.onConstantsChange === 'function') await options.onConstantsChange({ ...runtimeConstants });
            return send(res, HTTP_STATUS.OK, { ok: true, values: runtimeConstants });
        }

        if (pathname === '/api/admin/backups' && method === 'GET') {
            const backupDirectory = path.join(dataDirectory, 'backups');
            const items = [];
            async function collectArchives(directory, relative = '') {
                for (const entry of await fs.promises.readdir(directory, { withFileTypes: true }).catch(() => [])) {
                    const fullPath = path.join(directory, entry.name);
                    const rel = path.posix.join(relative, entry.name);
                    if (entry.isDirectory() && entry.name !== '.' && entry.name !== '..') {
                        await collectArchives(fullPath, rel);
                    } else if (entry.isFile() && entry.name.endsWith('.zip')) {
                        const stat = await fs.promises.stat(fullPath).catch(() => null);
                        if (stat) items.push({ name: rel, size: stat.size, createdAt: stat.mtime.toISOString() });
                    }
                }
            }
            await collectArchives(backupDirectory);
            return send(res, HTTP_STATUS.OK, items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        }
        if (pathname === '/api/admin/backups/export' && method === 'POST') {
            const body = await readJsonBody(req);
            const scope = body.scope || 'all';
            let maintenanceStarted = false;
            try {
                if (typeof options.beforeBackup === 'function') {
                    await options.beforeBackup(scope);
                    maintenanceStarted = true;
                }
                const backup = await createBackup({ dataDirectory, scope });
                await storeBackupArchive(backup);
                res.writeHead(HTTP_STATUS.OK, {
                    'Content-Type': 'application/zip',
                    'Content-Disposition': `attachment; filename="${backup.filename}"`,
                    'Content-Length': backup.buffer.length,
                    'Cache-Control': 'no-store'
                });
                res.end(backup.buffer);
            } finally {
                if (maintenanceStarted && typeof options.afterBackup === 'function') await options.afterBackup(scope);
            }
            return;
        }
        if (pathname === '/api/admin/backups/restore' && method === 'POST') {
            if (String(req.headers['x-confirm-restore'] || '') !== 'true') return send(res, HTTP_STATUS.BAD_REQUEST, { error: 'Для восстановления требуется явное подтверждение.' });
            const buffer = await readBody(req, runtimeNumber('adminMaxBackupBodyMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE);
            let maintenanceStarted = false;
            try {
                if (typeof options.beforeRestore === 'function') {
                    await options.beforeRestore();
                    maintenanceStarted = true;
                }
                const result = await restoreBackup({ dataDirectory, buffer, createSafetyBackup: true });
                if (typeof options.onRestore === 'function') await options.onRestore(result);
                return send(res, HTTP_STATUS.OK, { ok: true, ...result });
            } finally {
                if (maintenanceStarted && typeof options.afterRestore === 'function') await options.afterRestore();
            }
        }

        return send(res, HTTP_STATUS.NOT_FOUND, { error: 'API endpoint not found.' });
    }

    function handleRequest(req, res) {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        if (url.pathname === '/admin' || url.pathname === '/admin/') {
            sendFile(res, path.join(publicDirectory, 'admin.html'), 'text/html; charset=utf-8');
            return true;
        }
        if (url.pathname === '/admin.js') {
            sendFile(res, path.join(publicDirectory, 'admin.js'), 'application/javascript; charset=utf-8');
            return true;
        }
        if (url.pathname === '/admin.css') {
            sendFile(res, path.join(publicDirectory, 'admin.css'), 'text/css; charset=utf-8');
            return true;
        }
        if (!url.pathname.startsWith('/api/admin/')) return false;
        handleApi(req, res, url).catch(error => {
            console.error('[admin API]', error.stack || error.message);
            if (!res.headersSent) send(res, error.status || HTTP_STATUS.INTERNAL_SERVER_ERROR, { error: error.status ? error.message : 'Внутренняя ошибка сервера.' });
            else if (!res.writableEnded && !res.destroyed) res.destroy();
        });
        return true;
    }

    function getPermissionsForUser(chatId) { return getPermissions(chatId); }
    function canViewReport(chatId) {
        if (typeof options.isTelegramAdmin === 'function' && options.isTelegramAdmin(chatId)) return true;
        return getPermissions(chatId).aiReportAllowed;
    }

    async function recordIncomingMessage(chatId, user, text) {
        appendMessage({
            chatId: String(chatId),
            direction: 'incoming',
            sender: 'user',
            username: user && user.username || '',
            firstName: user && user.first_name || '',
            text: String(text || '').slice(0, runtimeNumber('maxAdminMessageLength'))
        });
    }

    async function getAuditPermission(chatId) { return getPermissions(chatId).auditAllowed; }

    async function reloadState() {
        const loadedAccounts = readJson(accountsPath, []);
        const loadedPermissions = readJson(permissionsPath, {});
        const loadedConstants = readJson(constantsPath, {});
        accounts = Array.isArray(loadedAccounts) ? loadedAccounts.filter(item => item && typeof item.username === 'string' && ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.test(item.username) && ['owner', 'admin'].includes(item.role) && item.password && new RegExp(`^[a-f0-9]{${ADMIN_SECURITY_LIMITS.PASSWORD_SALT_HEX_LENGTH}}$`, 'i').test(String(item.password.salt || '')) && new RegExp(`^[a-f0-9]{${ADMIN_SECURITY_LIMITS.PASSWORD_HASH_HEX_LENGTH}}$`, 'i').test(String(item.password.hash || ''))) : [];
        permissions = loadedPermissions && typeof loadedPermissions === 'object' && !Array.isArray(loadedPermissions) ? loadedPermissions : {};
        runtimeConstants = { ...defaultConstants(), ...(loadedConstants && typeof loadedConstants === 'object' && !Array.isArray(loadedConstants) ? loadedConstants : {}) };
        for (const [key, definition] of Object.entries(CONSTANT_DEFINITIONS)) {
            const value = runtimeConstants[key];
            runtimeConstants[key] = definition.type === 'boolean' ? Boolean(value) : (Number.isFinite(Number(value)) && (definition.type !== 'integer' || Number.isInteger(Number(value))) && Number(value) >= definition.min && Number(value) <= definition.max ? Number(value) : definition.default);
        }
        await ensureBootstrapAccount();
        sessions.clear();
    }

    ready = ensureBootstrapAccount().catch(error => {
        console.error('[admin] Bootstrap failed:', error.message);
        throw error;
    });

    return {
        handleRequest,
        getPermissions: getPermissionsForUser,
        canViewReport,
        getAuditPermission,
        recordIncomingMessage,
        clearConversation,
        getRuntimeConstants: () => ({ ...runtimeConstants }),
        getTelegramAdmins: () => accounts.map(item => item.username),
        isAdminAccount: username => accounts.some(item => item.username === username),
        reload: reloadState,
        ready,
        stop: () => sessions.clear()
    };
}

module.exports = { createAdminServer, DEFAULT_PERMISSIONS, CONSTANT_DEFINITIONS };
