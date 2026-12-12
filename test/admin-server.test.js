'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createAdminServer } = require('../adminServer');
const { resetOwnerCredentials } = require('../adminCredentials');

async function temporaryDirectory(t) {
    const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'kufar-admin-test-'));
    t.after(() => fs.promises.rm(directory, { recursive: true, force: true }));
    return directory;
}

async function startServer(t, options) {
    const admin = createAdminServer(options);
    await admin.ready;
    const server = http.createServer((req, res) => {
        const handled = admin.handleRequest(req, res);
        if (!handled && !res.writableEnded) {
            res.statusCode = 404;
            res.end('not found');
        }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(async () => {
        admin.stop();
        await new Promise(resolve => server.close(resolve));
    });
    return { admin, base: `http://127.0.0.1:${server.address().port}` };
}

async function login(base, username, password) {
    const response = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const body = await response.json();
    const cookie = (response.headers.get('set-cookie') || '').split(';')[0];
    return { response, body, cookie };
}

async function api(base, route, { cookie, csrf, method = 'GET', body } = {}) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (csrf) headers['X-CSRF-Token'] = csrf;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${base}${route}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : await response.text();
    return { response, data };
}


test('admin session cookie is Secure only when the incoming request is HTTPS', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    const oldPublicBaseUrl = process.env.PUBLIC_BASE_URL;
    process.env.ADMIN_USERNAME = 'proxy-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-proxy-password';
    process.env.PUBLIC_BASE_URL = 'https://admin.example.test';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
        if (oldPublicBaseUrl === undefined) delete process.env.PUBLIC_BASE_URL;
        else process.env.PUBLIC_BASE_URL = oldPublicBaseUrl;
    });

    const dataDirectory = await temporaryDirectory(t);
    const { base } = await startServer(t, { dataDirectory });
    const response = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https' },
        body: JSON.stringify({ username: 'proxy-owner', password: 'A-secure-proxy-password' })
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie') || '', /; Secure(?:;|$)/i);
});

test('bootstrap rejects a configured administrator password weaker than policy', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'weak-owner';
    process.env.ADMIN_PASSWORD = 'weak';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    const admin = createAdminServer({ dataDirectory });
    t.after(() => admin.stop());
    await assert.rejects(admin.ready, /ADMIN_PASSWORD должен содержать от 12 до 200 символов/);
});

test('conversation cleanup removes one chat and preserves other chats and malformed JSONL', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'history-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-history-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    const admin = createAdminServer({ dataDirectory });
    await admin.ready;
    t.after(() => admin.stop());
    await admin.recordIncomingMessage('100', { username: 'first' }, 'remove me');
    await admin.recordIncomingMessage('200', { username: 'second' }, 'keep me');
    const messagesPath = path.join(dataDirectory, 'admin-messages.jsonl');
    await fs.promises.appendFile(messagesPath, '{invalid-json-line}\n');

    assert.equal(await admin.clearConversation('100'), 1);
    const lines = (await fs.promises.readFile(messagesPath, 'utf8')).trimEnd().split('\n');
    assert.equal(lines.length, 2);
    assert.equal(JSON.parse(lines[0]).chatId, '200');
    assert.equal(lines[1], '{invalid-json-line}');
});

test('stale .env credentials can be safely synchronized with the stored owner account', async t => {
    const envKeys = ['ADMIN_USERNAME', 'ADMIN_PASSWORD', 'PUBLIC_BASE_URL', 'ADMIN_URL'];
    const oldEnv = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
    process.env.ADMIN_USERNAME = 'persistent-owner';
    process.env.ADMIN_PASSWORD = 'First-owner-password-2026';
    delete process.env.PUBLIC_BASE_URL;
    delete process.env.ADMIN_URL;
    t.after(() => {
        for (const key of envKeys) {
            if (oldEnv[key] === undefined) delete process.env[key];
            else process.env[key] = oldEnv[key];
        }
    });

    const dataDirectory = await temporaryDirectory(t);
    const { admin, base } = await startServer(t, { dataDirectory });

    // The owner record is persistent: changing .env later must not silently change its hash.
    process.env.ADMIN_PASSWORD = 'Second-owner-password-2026';
    const loginInfo = await api(base, '/api/admin/login-info');
    assert.equal(loginInfo.data.ownerExists, true);
    assert.equal(loginInfo.data.adminToastDurationMs, require('../constants').RUNTIME_CONSTANT_DEFINITIONS.adminToastDurationMs.default);
    assert.equal(loginInfo.data.fileSizeUnits.BYTES_PER_KILOBYTE, require('../constants').FILE_SIZE_UNITS.BYTES_PER_KILOBYTE);
    assert.equal(loginInfo.data.timeUnits.HOURS_PER_DAY, require('../constants').TIME_UNITS.HOURS_PER_DAY);
    assert.equal(require('../package.json').scripts['admin:reset'], 'node reset-admin.js');
    assert.equal(loginInfo.data.configuredUsernameMatchesStoredOwner, true);
    assert.equal(loginInfo.data.configuredCredentialsMatchStoredOwner, false);

    const staleLogin = await login(base, 'persistent-owner', 'Second-owner-password-2026');
    assert.equal(staleLogin.response.status, 401);
    assert.equal(staleLogin.body.code, 'ADMIN_CREDENTIALS_STALE');

    resetOwnerCredentials(dataDirectory, 'persistent-owner', 'Second-owner-password-2026');
    await admin.reload();
    const validLogin = await login(base, 'persistent-owner', 'Second-owner-password-2026');
    assert.equal(validLogin.response.status, 200);
    assert.ok(validLogin.cookie.startsWith('kn_session='));
    assert.equal(/;\s*Secure(?:;|$)/i.test(validLogin.response.headers.get('set-cookie') || ''), false, 'plain HTTP local access must not receive a Secure-only cookie');
    const session = await api(base, '/api/admin/me', { cookie: validLogin.cookie });
    assert.equal(session.response.status, 200);
});

test('admin bootstrap requires password change, protects APIs with session and CSRF', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'owner';
    delete process.env.ADMIN_PASSWORD;
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    const { base } = await startServer(t, { dataDirectory });
    const firstLogin = await login(base, 'owner', 'admin');
    assert.equal(firstLogin.response.status, 200);
    assert.equal(firstLogin.body.mustChangePassword, true);

    const blocked = await api(base, '/api/admin/system', { cookie: firstLogin.cookie });
    assert.equal(blocked.response.status, 403);

    const noCsrf = await api(base, '/api/admin/change-password', {
        cookie: firstLogin.cookie,
        method: 'POST',
        body: { currentPassword: 'admin', newPassword: 'Strong-password-2026' }
    });
    assert.equal(noCsrf.response.status, 403);

    const changed = await api(base, '/api/admin/change-password', {
        cookie: firstLogin.cookie,
        csrf: firstLogin.body.csrf,
        method: 'POST',
        body: { currentPassword: 'admin', newPassword: 'Strong-password-2026' }
    });
    assert.equal(changed.response.status, 200);

    const secondLogin = await login(base, 'owner', 'Strong-password-2026');
    assert.equal(secondLogin.response.status, 200);
    assert.equal(secondLogin.body.mustChangePassword, false);
    const currentSession = await api(base, '/api/admin/me', { cookie: secondLogin.cookie });
    assert.equal(currentSession.response.status, 200);
    assert.equal(typeof currentSession.data.csrf, 'string');
    assert.ok(currentSession.data.csrf.length > 10);
    const system = await api(base, '/api/admin/system', { cookie: secondLogin.cookie });
    assert.equal(system.response.status, 200);
    assert.ok(system.data.memory.systemTotal > 0);
});

test('admin APIs do not expose Gemini secrets and validate editable user config', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'secure-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-setup-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    const user = {
        profile: { firstName: 'Test User', username: 'test_user' },
        filters: [{ name: 'Old', minPrice: 1, maxPrice: 2 }],
        aiApiKeys: [{ key: 'GEMINI-TOP-SECRET', name: 'private-key' }],
        aiApiKeyNames: ['private-key'],
        aiCustomPrompt: 'Existing prompt',
        aiFilterEnabled: true,
        statusesTxtObj: { monitoringOn: 'ON', monitoringOff: 'OFF' },
        statusText: 'OFF'
    };
    const saved = [];
    const { base } = await startServer(t, {
        dataDirectory,
        getUser: id => id === '42' ? user : null,
        getUsers: () => [{ id: '42', user }],
        saveUser: async (value, id) => saved.push({ id, value: structuredClone(value) }),
        bot: { sendMessage: async () => ({ message_id: 1 }) }
    });
    const session = await login(base, 'secure-owner', 'A-secure-setup-password');
    assert.equal(session.response.status, 200);

    const details = await api(base, '/api/admin/users/42', { cookie: session.cookie });
    assert.equal(details.response.status, 200);
    assert.equal(details.data.aiTokensCount, 1);
    assert.deepEqual(details.data.aiTokenNames, ['private-key']);
    assert.equal(JSON.stringify(details.data).includes('GEMINI-TOP-SECRET'), false);

    const updated = await api(base, '/api/admin/users/42/config', {
        cookie: session.cookie,
        csrf: session.body.csrf,
        method: 'PATCH',
        body: {
            filters: [{ name: 'New', minPrice: 10, maxPrice: 50, category: 'phones', extraAdminProperty: 'must be stripped' }],
            aiCustomPrompt: 'Updated prompt',
            aiSendRejected: true,
            aiApiKey: 'MALICIOUS-REPLACEMENT'
        }
    });
    assert.equal(updated.response.status, 200);
    assert.equal(user.filters[0].name, 'New');
    assert.equal(user.filters[0].extraAdminProperty, undefined);
    assert.equal(user.aiApiKey, undefined);
    assert.equal(user.aiApiKeys[0].key, 'GEMINI-TOP-SECRET');
    assert.equal(user.aiCustomPrompt, 'Updated prompt');
    assert.equal(user.aiSendRejected, true);
    assert.equal(saved.length, 1);

    const invalid = await api(base, '/api/admin/users/42/config', {
        cookie: session.cookie,
        csrf: session.body.csrf,
        method: 'PATCH',
        body: { aiPhotoCheckEnabled: 'yes' }
    });
    assert.equal(invalid.response.status, 400);
});

test('admin constants are allowlisted and update callback applies runtime values', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'config-owner';
    process.env.ADMIN_PASSWORD = 'Another-secure-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    let applied = null;
    const { base } = await startServer(t, {
        dataDirectory,
        onConstantsChange: async value => { applied = value; }
    });
    const session = await login(base, 'config-owner', 'Another-secure-password');
    const update = await api(base, '/api/admin/constants', {
        cookie: session.cookie,
        csrf: session.body.csrf,
        method: 'PUT',
        body: { values: { maxFiltersPerUser: 7, maxAiPhotoCount: 6 } }
    });
    assert.equal(update.response.status, 200);
    assert.equal(applied.maxFiltersPerUser, 7);
    assert.equal(applied.maxAiPhotoCount, 6);

    const forbidden = await api(base, '/api/admin/constants', {
        cookie: session.cookie,
        csrf: session.body.csrf,
        method: 'PUT',
        body: { values: { kufarRequestInterval: 1 } }
    });
    assert.equal(forbidden.response.status, 400);
});

test('exported admin backups are retained and Kufar constants are visible but immutable', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'backup-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-backup-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    await fs.promises.writeFile(path.join(dataDirectory, '42.json'), JSON.stringify({ filters: [] }));
    const { base } = await startServer(t, { dataDirectory });
    const session = await login(base, 'backup-owner', 'A-secure-backup-password');

    const constants = await api(base, '/api/admin/constants', { cookie: session.cookie });
    const kufarConcurrency = constants.data.find(item => item.key === 'CONCURRENCY');
    const successDuration = constants.data.find(item => item.key === 'successNoticeDurationMs');
    const adminToastDuration = constants.data.find(item => item.key === 'adminToastDurationMs');
    const journalChunk = constants.data.find(item => item.key === 'journalReadChunkKb');
    const backupCompression = constants.data.find(item => item.key === 'backupCompressionLevel');
    const lockedZipProtocol = constants.data.find(item => item.key === 'ZIP_FORMAT_CONSTANTS');
    assert.equal(successDuration.value, 1000, 'Telegram success state defaults to one second');
    assert.equal(adminToastDuration.editable, true);
    assert.equal(journalChunk.editable, true);
    assert.equal(backupCompression.editable, true);
    assert.equal(lockedZipProtocol.editable, false);
    assert.equal(kufarConcurrency.editable, false);
    assert.equal(kufarConcurrency.value, require('../constants').CONCURRENCY);
    const readonlyChange = await api(base, '/api/admin/constants', {
        cookie: session.cookie,
        csrf: session.body.csrf,
        method: 'PUT',
        body: { values: { CONCURRENCY: 1 } }
    });
    assert.equal(readonlyChange.response.status, 400);

    const exported = await fetch(`${base}/api/admin/backups/export`, {
        method: 'POST',
        headers: { Cookie: session.cookie, 'X-CSRF-Token': session.body.csrf, 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'users' })
    });
    assert.equal(exported.status, 200);
    assert.equal(exported.headers.get('content-type'), 'application/zip');
    const savedBackups = await api(base, '/api/admin/backups', { cookie: session.cookie });
    assert.equal(savedBackups.response.status, 200);
    assert.equal(savedBackups.data.length, 1);
    assert.match(savedBackups.data[0].name, /^kufar-notify-users-/);
    const savedPath = path.join(dataDirectory, 'backups', savedBackups.data[0].name);
    const stat = await fs.promises.stat(savedPath);
    assert.ok(stat.size > 0);
    assert.equal(stat.mode & 0o077, 0, 'backup archive must not be readable by group or others');
});


test('admin backup flow pauses before snapshot and always resumes after restore', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'maintenance-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-maintenance-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    await fs.promises.writeFile(path.join(dataDirectory, '42.json'), JSON.stringify({ filters: [] }));
    const events = [];
    const { base } = await startServer(t, {
        dataDirectory,
        beforeBackup: async () => events.push('before-backup'),
        afterBackup: async () => events.push('after-backup'),
        beforeRestore: async () => events.push('before-restore'),
        onRestore: async () => events.push('reload-state'),
        afterRestore: async () => events.push('after-restore')
    });
    const session = await login(base, 'maintenance-owner', 'A-secure-maintenance-password');

    const backupResponse = await fetch(`${base}/api/admin/backups/export`, {
        method: 'POST',
        headers: { Cookie: session.cookie, 'X-CSRF-Token': session.body.csrf, 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'all' })
    });
    assert.equal(backupResponse.status, 200);
    const backupBuffer = Buffer.from(await backupResponse.arrayBuffer());
    assert.ok(backupBuffer.length > 0);
    assert.deepEqual(events, ['before-backup', 'after-backup']);

    events.length = 0;
    const restoreResponse = await fetch(`${base}/api/admin/backups/restore`, {
        method: 'POST',
        headers: { Cookie: session.cookie, 'X-CSRF-Token': session.body.csrf, 'X-Confirm-Restore': 'true' },
        body: backupBuffer
    });
    assert.equal(restoreResponse.status, 200);
    assert.deepEqual(events, ['before-restore', 'reload-state', 'after-restore']);

    events.length = 0;
    const badRestore = await fetch(`${base}/api/admin/backups/restore`, {
        method: 'POST',
        headers: { Cookie: session.cookie, 'X-CSRF-Token': session.body.csrf, 'X-Confirm-Restore': 'true' },
        body: Buffer.from('not a zip archive')
    });
    assert.equal(badRestore.status, 500);
    assert.deepEqual(events, ['before-restore', 'after-restore']);
});

test('single and bulk admin blocks propagate access changes to runtime handlers', async t => {
    const oldUsername = process.env.ADMIN_USERNAME;
    const oldPassword = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_USERNAME = 'moderation-owner';
    process.env.ADMIN_PASSWORD = 'A-secure-moderation-password';
    t.after(() => {
        if (oldUsername === undefined) delete process.env.ADMIN_USERNAME;
        else process.env.ADMIN_USERNAME = oldUsername;
        if (oldPassword === undefined) delete process.env.ADMIN_PASSWORD;
        else process.env.ADMIN_PASSWORD = oldPassword;
    });

    const dataDirectory = await temporaryDirectory(t);
    const makeUser = () => ({
        filters: [],
        statusesTxtObj: { monitoringOn: 'ON', monitoringOff: 'OFF' },
        statusText: 'ON', timeOfExecution: new Date(), arrForAlarms: []
    });
    const users = new Map([['11', makeUser()], ['22', makeUser()]]);
    const notified = [];
    const { base } = await startServer(t, {
        dataDirectory,
        getUser: id => users.get(String(id)),
        getUsers: () => [...users].map(([id, user]) => ({ id, user })),
        saveUser: async () => {},
        onPermissionChange: async (id, permissions) => notified.push({ id, permissions: { ...permissions } })
    });
    const session = await login(base, 'moderation-owner', 'A-secure-moderation-password');

    const single = await api(base, '/api/admin/users/11/block', {
        cookie: session.cookie, csrf: session.body.csrf, method: 'POST', body: {}
    });
    assert.equal(single.response.status, 200);
    assert.equal(notified.some(item => item.id === '11' && item.permissions.blocked), true);

    const bulk = await api(base, '/api/admin/users/bulk', {
        cookie: session.cookie, csrf: session.body.csrf, method: 'POST',
        body: { action: 'block', ids: ['22'] }
    });
    assert.equal(bulk.response.status, 200);
    assert.equal(notified.some(item => item.id === '22' && item.permissions.blocked), true);
});


test('admin static routes report the request as handled after sending their response', async t => {
    const dataDirectory = await temporaryDirectory(t);
    const admin = createAdminServer({ dataDirectory });
    await admin.ready;
    t.after(() => admin.stop());

    for (const [pathname, expectedType] of [
        ['/admin', 'text/html; charset=utf-8'],
        ['/admin.js', 'application/javascript; charset=utf-8'],
        ['/admin.css', 'text/css; charset=utf-8']
    ]) {
        const response = { headersSent: false, statusCode: null, headers: {}, body: null, writableEnded: false };
        response.writeHead = (status, headers) => {
            assert.equal(response.headersSent, false, `headers must only be written once for ${pathname}`);
            response.headersSent = true;
            response.statusCode = status;
            response.headers = headers;
        };
        response.end = body => {
            response.body = body;
            response.writableEnded = true;
        };
        const handled = admin.handleRequest({ url: pathname, headers: { host: 'localhost' } }, response);
        assert.equal(handled, true, `${pathname} must not fall through to the app's generic response`);
        assert.equal(response.statusCode, 200);
        assert.equal(response.headers['Content-Type'], expectedType);
        assert.ok(response.body && response.body.length > 0);
    }
});
