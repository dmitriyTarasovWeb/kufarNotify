'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
    createZip,
    extractZip,
    createBackup,
    inspectBackup,
    restoreBackup
} = require('../backup');

async function temporaryDirectory(t) {
    const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'kufar-notify-test-'));
    t.after(() => fs.promises.rm(directory, { recursive: true, force: true }));
    return directory;
}

async function put(directory, relative, value) {
    const target = path.join(directory, relative);
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(target, typeof value === 'string' ? value : JSON.stringify(value, null, 2));
    return target;
}

test('ZIP round-trip preserves entries and rejects traversal paths', () => {
    const archive = createZip([{ name: 'data/42.json', data: Buffer.from('{"ok":true}') }]);
    const extracted = extractZip(archive);
    assert.equal(extracted.get('data/42.json').toString(), '{"ok":true}');

    const malicious = createZip([{ name: '../outside.txt', data: 'nope' }]);
    assert.throws(() => extractZip(malicious), /небезопасный путь/i);
});

test('full backup validates and restores all supported state transactionally', async t => {
    const source = await temporaryDirectory(t);
    const target = await temporaryDirectory(t);
    await put(source, '42.json', { filters: [{ name: 'Laptop', minPrice: 100, maxPrice: 900 }], aiApiKeys: [{ key: 'secret-key', name: 'main' }] });
    await put(source, 'admin-accounts.json', [{ username: 'owner', role: 'owner', password: { salt: 'a'.repeat(32), hash: 'b'.repeat(128) } }]);
    await put(source, 'user-permissions.json', { '42': { aiAllowed: true, blocked: false } });
    await put(source, 'admin-messages.jsonl', JSON.stringify({ chatId: '42', text: 'hello' }) + '\n');
    await put(source, 'ai-details/42.jsonl', JSON.stringify({ event: 'ai-check' }) + '\n');
    await put(source, 'system-metrics.jsonl', JSON.stringify({ type: 'sample' }) + '\n');
    await put(source, 'backups/old.zip', 'must-not-be-nested');

    const backup = await createBackup({ dataDirectory: source, scope: 'all' });
    const inspected = await inspectBackup(backup.buffer);
    assert.equal(inspected.manifest.scope, 'all');
    assert.ok(inspected.files.has('data/42.json'));
    assert.ok(!inspected.files.has('data/backups/old.zip'));

    await put(target, '42.json', { stale: true });
    await put(target, '99.json', { staleUser: true });
    await put(target, 'admin-messages.jsonl', '{"stale":true}\n');
    const result = await restoreBackup({ dataDirectory: target, buffer: backup.buffer, createSafetyBackup: true });
    assert.equal(result.scope, 'all');
    assert.equal(result.restoredFiles, 6);
    assert.deepEqual(JSON.parse(await fs.promises.readFile(path.join(target, '42.json'), 'utf8')).filters[0].name, 'Laptop');
    assert.equal(await fs.promises.access(path.join(target, '99.json')).then(() => true, () => false), false);
    assert.equal(await fs.promises.access(path.join(target, 'backups/pre-restore')).then(() => true, () => false), true);
});


test('pre-restore safety snapshots have a bounded retention count', async t => {
    const data = await temporaryDirectory(t);
    await put(data, '42.json', { current: true });
    const backup = await createBackup({ dataDirectory: data, scope: 'all' });
    for (let index = 0; index < 7; index++) {
        await restoreBackup({ dataDirectory: data, buffer: backup.buffer, createSafetyBackup: true });
    }
    const snapshotDirectory = path.join(data, 'backups', 'pre-restore');
    const snapshots = (await fs.promises.readdir(snapshotDirectory)).filter(name => name.endsWith('.zip'));
    assert.equal(snapshots.length, 5);
});

test('personal backups contain only the owner profile and cannot be restored by another user', async t => {
    const data = await temporaryDirectory(t);
    const destination = await temporaryDirectory(t);
    await put(data, '100.json', { filters: [{ name: 'for user 100' }] });
    await put(data, '200.json', { filters: [{ name: 'for user 200' }] });
    await put(data, 'admin-accounts.json', [{ username: 'private admin data' }]);

    const personal = await createBackup({ dataDirectory: data, scope: 'user', userId: 100 });
    const inspected = await inspectBackup(personal.buffer);
    assert.equal(inspected.manifest.userId, '100');
    assert.deepEqual([...inspected.files.keys()].sort(), ['data/100.json', 'manifest.json']);
    await assert.rejects(
        restoreBackup({ dataDirectory: destination, buffer: personal.buffer, expectedUserId: 200, createSafetyBackup: false }),
        /другому Telegram-пользователю/i
    );
    await restoreBackup({ dataDirectory: destination, buffer: personal.buffer, expectedUserId: 100, createSafetyBackup: false });
    assert.equal(JSON.parse(await fs.promises.readFile(path.join(destination, '100.json'), 'utf8')).filters[0].name, 'for user 100');
});

test('users backup includes audit-bot subscription state and prunes stale user records', async t => {
    const source = await temporaryDirectory(t);
    const destination = await temporaryDirectory(t);
    await put(source, '42.json', { filters: [] });
    await put(source, 'secondBotSubscribers.json', { '42': { enabled: true, everStarted: true } });
    await put(source, 'admin-accounts.json', [{ username: 'must-not-be-in-users-backup' }]);
    const backup = await createBackup({ dataDirectory: source, scope: 'users' });
    const inspected = await inspectBackup(backup.buffer);
    assert.ok(inspected.files.has('data/secondBotSubscribers.json'));
    assert.ok(!inspected.files.has('data/admin-accounts.json'));

    await put(destination, '99.json', { stale: true });
    const result = await restoreBackup({ dataDirectory: destination, buffer: backup.buffer, createSafetyBackup: false });
    assert.equal(result.scope, 'users');
    assert.equal(await fs.promises.access(path.join(destination, '99.json')).then(() => true, () => false), false);
    assert.deepEqual(JSON.parse(await fs.promises.readFile(path.join(destination, 'secondBotSubscribers.json'), 'utf8'))['42'], { enabled: true, everStarted: true });
});

test('tampered payload fails integrity verification before any restore changes', async t => {
    const source = await temporaryDirectory(t);
    const target = await temporaryDirectory(t);
    await put(source, '42.json', { safe: true });
    await put(target, '42.json', { original: true });
    const backup = await createBackup({ dataDirectory: source, scope: 'all' });
    const damaged = Buffer.from(backup.buffer);
    // Change a byte inside the ZIP payload while leaving the central directory and manifest untouched.
    const manifestNameLength = Buffer.from('manifest.json').length;
    const compressedPayloadOffset = 30 + manifestNameLength;
    assert.ok(compressedPayloadOffset < damaged.length - 22);
    damaged[compressedPayloadOffset + 2] ^= 0x01;
    await assert.rejects(inspectBackup(damaged));
    assert.deepEqual(JSON.parse(await fs.promises.readFile(path.join(target, '42.json'), 'utf8')), { original: true });
});
