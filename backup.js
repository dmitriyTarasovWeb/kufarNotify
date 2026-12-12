'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getRuntimeNumber } = require('./runtimeConstants');
const { FILE_SIZE_UNITS, ZIP_FORMAT_CONSTANTS: ZIP } = require('./constants');
const zlib = require('zlib');

const BACKUP_FORMAT = 'kufar-notify-backup';
const BACKUP_VERSION = 2;
const maxArchiveBytes = () => getRuntimeNumber('backupMaxArchiveMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE;
const maxUncompressedBytes = () => getRuntimeNumber('backupMaxUncompressedMb') * FILE_SIZE_UNITS.BYTES_PER_MEGABYTE;
const preRestoreRetentionCount = () => getRuntimeNumber('backupPreRestoreRetentionCount');
const maxArchiveEntries = () => getRuntimeNumber('backupMaxEntries');
const CRC_TABLE = new Uint32Array(ZIP.CRC_TABLE_SIZE);
for (let n = 0; n < ZIP.CRC_TABLE_SIZE; n++) {
    let c = n;
    for (let k = 0; k < ZIP.CRC_TABLE_BITS; k++) c = (c & 1) ? (ZIP.CRC_POLYNOMIAL ^ (c >>> 1)) : (c >>> 1);
    CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
    let crc = ZIP.CRC_INITIAL_VALUE;
    for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & ZIP.CRC_BYTE_MASK] ^ (crc >>> 8);
    return (crc ^ ZIP.CRC_INITIAL_VALUE) >>> 0;
}

function dosDateTime(date = new Date()) {
    const year = Math.max(ZIP.DOS_EPOCH_YEAR, date.getFullYear());
    const time = (date.getHours() << ZIP.DOS_TIME_HOUR_SHIFT) | (date.getMinutes() << ZIP.DOS_TIME_MINUTE_SHIFT) | Math.floor(date.getSeconds() / ZIP.DOS_TIME_SECONDS_PER_UNIT);
    const day = ((year - ZIP.DOS_EPOCH_YEAR) << ZIP.DOS_DATE_YEAR_SHIFT) | ((date.getMonth() + 1) << ZIP.DOS_DATE_MONTH_SHIFT) | date.getDate();
    return { time, date: day };
}

function createZip(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const { time, date } = dosDateTime();

    for (const entry of entries) {
        const name = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
        const input = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
        const compressed = zlib.deflateRawSync(input, { level: getRuntimeNumber('backupCompressionLevel') });
        const checksum = crc32(input);
        const local = Buffer.alloc(ZIP.LOCAL_FILE_HEADER_BYTES);
        local.writeUInt32LE(ZIP.LOCAL_FILE_SIGNATURE, ZIP.LOCAL_HEADER_OFFSETS.SIGNATURE);
        local.writeUInt16LE(ZIP.VERSION_NEEDED, ZIP.LOCAL_HEADER_OFFSETS.VERSION);
        local.writeUInt16LE(ZIP.UTF8_FLAG, ZIP.LOCAL_HEADER_OFFSETS.FLAGS);
        local.writeUInt16LE(ZIP.DEFLATE_METHOD, ZIP.LOCAL_HEADER_OFFSETS.METHOD);
        local.writeUInt16LE(time, ZIP.LOCAL_HEADER_OFFSETS.TIME);
        local.writeUInt16LE(date, ZIP.LOCAL_HEADER_OFFSETS.DATE);
        local.writeUInt32LE(checksum, ZIP.LOCAL_HEADER_OFFSETS.CRC32);
        local.writeUInt32LE(compressed.length, ZIP.LOCAL_HEADER_OFFSETS.COMPRESSED_SIZE);
        local.writeUInt32LE(input.length, ZIP.LOCAL_HEADER_OFFSETS.UNCOMPRESSED_SIZE);
        local.writeUInt16LE(name.length, ZIP.LOCAL_HEADER_OFFSETS.FILE_NAME_LENGTH);
        local.writeUInt16LE(0, ZIP.LOCAL_HEADER_OFFSETS.EXTRA_LENGTH);
        localParts.push(local, name, compressed);

        const central = Buffer.alloc(ZIP.CENTRAL_DIRECTORY_HEADER_BYTES);
        central.writeUInt32LE(ZIP.CENTRAL_DIRECTORY_SIGNATURE, ZIP.CENTRAL_HEADER_OFFSETS.SIGNATURE);
        central.writeUInt16LE(ZIP.VERSION_MADE_BY_UNIX, ZIP.CENTRAL_HEADER_OFFSETS.VERSION_MADE_BY);
        central.writeUInt16LE(ZIP.VERSION_NEEDED, ZIP.CENTRAL_HEADER_OFFSETS.VERSION_NEEDED);
        central.writeUInt16LE(ZIP.UTF8_FLAG, ZIP.CENTRAL_HEADER_OFFSETS.FLAGS);
        central.writeUInt16LE(ZIP.DEFLATE_METHOD, ZIP.CENTRAL_HEADER_OFFSETS.METHOD);
        central.writeUInt16LE(time, ZIP.CENTRAL_HEADER_OFFSETS.TIME);
        central.writeUInt16LE(date, ZIP.CENTRAL_HEADER_OFFSETS.DATE);
        central.writeUInt32LE(checksum, ZIP.CENTRAL_HEADER_OFFSETS.CRC32);
        central.writeUInt32LE(compressed.length, ZIP.CENTRAL_HEADER_OFFSETS.COMPRESSED_SIZE);
        central.writeUInt32LE(input.length, ZIP.CENTRAL_HEADER_OFFSETS.UNCOMPRESSED_SIZE);
        central.writeUInt16LE(name.length, ZIP.CENTRAL_HEADER_OFFSETS.FILE_NAME_LENGTH);
        central.writeUInt16LE(0, ZIP.CENTRAL_HEADER_OFFSETS.EXTRA_LENGTH);
        central.writeUInt16LE(0, ZIP.CENTRAL_HEADER_OFFSETS.COMMENT_LENGTH);
        central.writeUInt16LE(0, ZIP.CENTRAL_HEADER_OFFSETS.DISK_NUMBER_START);
        central.writeUInt16LE(0, ZIP.CENTRAL_HEADER_OFFSETS.INTERNAL_ATTRIBUTES);
        central.writeUInt32LE(0, ZIP.CENTRAL_HEADER_OFFSETS.EXTERNAL_ATTRIBUTES);
        central.writeUInt32LE(offset, ZIP.CENTRAL_HEADER_OFFSETS.LOCAL_HEADER_OFFSET);
        centralParts.push(central, name);
        offset += local.length + name.length + compressed.length;
    }

    const centralDirectory = Buffer.concat(centralParts);
    const end = Buffer.alloc(ZIP.END_OF_CENTRAL_DIRECTORY_BYTES);
    end.writeUInt32LE(ZIP.END_OF_CENTRAL_DIRECTORY_SIGNATURE, ZIP.END_HEADER_OFFSETS.SIGNATURE);
    end.writeUInt16LE(0, ZIP.END_HEADER_OFFSETS.DISK_NUMBER);
    end.writeUInt16LE(0, ZIP.END_HEADER_OFFSETS.CENTRAL_DISK);
    end.writeUInt16LE(entries.length, ZIP.END_HEADER_OFFSETS.ENTRIES_ON_DISK);
    end.writeUInt16LE(entries.length, ZIP.END_HEADER_OFFSETS.TOTAL_ENTRIES);
    end.writeUInt32LE(centralDirectory.length, ZIP.END_HEADER_OFFSETS.CENTRAL_SIZE);
    end.writeUInt32LE(offset, ZIP.END_HEADER_OFFSETS.CENTRAL_OFFSET);
    end.writeUInt16LE(0, ZIP.END_HEADER_OFFSETS.COMMENT_LENGTH);
    return Buffer.concat([...localParts, centralDirectory, end]);
}

function extractZip(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < ZIP.END_OF_CENTRAL_DIRECTORY_BYTES || buffer.length > maxArchiveBytes()) {
        throw new Error(`Размер ZIP-архива недопустим. Максимум — ${getRuntimeNumber('backupMaxArchiveMb')} МБ.`);
    }
    let eocd = -1;
    const min = Math.max(0, buffer.length - ZIP.MAX_EOCD_SCAN_BYTES);
    for (let i = buffer.length - ZIP.END_OF_CENTRAL_DIRECTORY_BYTES; i >= min; i--) {
        if (buffer.readUInt32LE(i) === ZIP.END_OF_CENTRAL_DIRECTORY_SIGNATURE) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Не найден заголовок ZIP-архива.');
    const diskNumber = buffer.readUInt16LE(eocd + ZIP.END_HEADER_OFFSETS.DISK_NUMBER);
    const centralDisk = buffer.readUInt16LE(eocd + ZIP.END_HEADER_OFFSETS.CENTRAL_DISK);
    const diskEntries = buffer.readUInt16LE(eocd + ZIP.END_HEADER_OFFSETS.ENTRIES_ON_DISK);
    const totalEntries = buffer.readUInt16LE(eocd + ZIP.END_HEADER_OFFSETS.TOTAL_ENTRIES);
    const centralSize = buffer.readUInt32LE(eocd + ZIP.END_HEADER_OFFSETS.CENTRAL_SIZE);
    const centralOffset = buffer.readUInt32LE(eocd + ZIP.END_HEADER_OFFSETS.CENTRAL_OFFSET);
    if (diskNumber || centralDisk || diskEntries !== totalEntries || totalEntries > maxArchiveEntries()) {
        throw new Error(`Многочастные ZIP-архивы не поддерживаются; максимальное число файлов — ${maxArchiveEntries().toLocaleString('ru-RU')}.`);
    }
    if (centralOffset + centralSize > eocd) throw new Error('Некорректная таблица ZIP-архива.');

    const files = new Map();
    let pos = centralOffset;
    let totalSize = 0;
    for (let i = 0; i < totalEntries; i++) {
        if (pos + ZIP.CENTRAL_DIRECTORY_HEADER_BYTES > buffer.length || buffer.readUInt32LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.SIGNATURE) !== ZIP.CENTRAL_DIRECTORY_SIGNATURE) throw new Error('Повреждён каталог ZIP-архива.');
        const flags = buffer.readUInt16LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.FLAGS);
        const method = buffer.readUInt16LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.METHOD);
        const expectedCrc = buffer.readUInt32LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.CRC32);
        const compressedSize = buffer.readUInt32LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.COMPRESSED_SIZE);
        const uncompressedSize = buffer.readUInt32LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.UNCOMPRESSED_SIZE);
        const nameLength = buffer.readUInt16LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.FILE_NAME_LENGTH);
        const extraLength = buffer.readUInt16LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.EXTRA_LENGTH);
        const commentLength = buffer.readUInt16LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.COMMENT_LENGTH);
        const localOffset = buffer.readUInt32LE(pos + ZIP.CENTRAL_HEADER_OFFSETS.LOCAL_HEADER_OFFSET);
        const nameStart = pos + ZIP.CENTRAL_DIRECTORY_HEADER_BYTES;
        const name = buffer.subarray(nameStart, nameStart + nameLength).toString('utf8');
        pos = nameStart + nameLength + extraLength + commentLength;

        if (flags & ZIP.ENCRYPTED_FLAG) throw new Error(`Файл ${name} зашифрован и не может быть проверен.`);
        if (method !== ZIP.STORE_METHOD && method !== ZIP.DEFLATE_METHOD) throw new Error(`Для файла ${name} используется неподдерживаемый метод сжатия.`);
        if (!name || name.includes('\\') || name.includes('\0') || name.startsWith('/') || /^[a-zA-Z]:/.test(name) || name.split('/').some(part => part === '..')) {
            throw new Error(`Архив содержит небезопасный путь: ${name}`);
        }
        if (name.endsWith('/')) continue;
        if (files.has(name)) throw new Error(`В архиве повторяется файл: ${name}`);
        totalSize += uncompressedSize;
        if (totalSize > maxUncompressedBytes() || compressedSize > maxArchiveBytes()) throw new Error('Содержимое архива превышает допустимый размер.');
        if (localOffset + ZIP.LOCAL_FILE_HEADER_BYTES > buffer.length || buffer.readUInt32LE(localOffset) !== ZIP.LOCAL_FILE_SIGNATURE) throw new Error(`Повреждён заголовок файла ${name}.`);
        const localNameLength = buffer.readUInt16LE(localOffset + ZIP.LOCAL_HEADER_OFFSETS.FILE_NAME_LENGTH);
        const localExtraLength = buffer.readUInt16LE(localOffset + ZIP.LOCAL_HEADER_OFFSETS.EXTRA_LENGTH);
        const localName = buffer.subarray(localOffset + ZIP.LOCAL_FILE_HEADER_BYTES, localOffset + ZIP.LOCAL_FILE_HEADER_BYTES + localNameLength).toString('utf8');
        if (localName !== name) throw new Error(`Имя файла ${name} не совпадает в заголовках ZIP.`);
        const dataStart = localOffset + ZIP.LOCAL_FILE_HEADER_BYTES + localNameLength + localExtraLength;
        const dataEnd = dataStart + compressedSize;
        if (dataEnd > buffer.length) throw new Error(`Данные файла ${name} обрезаны.`);
        const compressedData = buffer.subarray(dataStart, dataEnd);
        let data;
        try { data = method === 0 ? Buffer.from(compressedData) : zlib.inflateRawSync(compressedData, { maxOutputLength: maxUncompressedBytes() }); }
        catch (_) { throw new Error(`Не удалось распаковать файл ${name}.`); }
        if (data.length !== uncompressedSize || crc32(data) !== expectedCrc) throw new Error(`Контрольная сумма или размер файла ${name} не совпадает.`);
        files.set(name, data);
    }
    return files;
}

function walkFiles(directory, relative = '') {
    if (!fs.existsSync(directory)) return [];
    const out = [];
    for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
        if (item.name.startsWith('.') || item.name.endsWith('.tmp') || item.name.includes('.compact-') || item.name.endsWith('.pending')) continue;
        const abs = path.join(directory, item.name);
        const rel = path.posix.join(relative, item.name);
        if (item.isDirectory() && item.name !== 'backups') out.push(...walkFiles(abs, rel));
        else if (item.isFile()) out.push({ abs, relative: rel });
    }
    return out;
}

function scopeMatches(relative, scope, userId) {
    const base = path.basename(relative);
    if (scope === 'all') return true;
    if (scope === 'user') return /^-?\d+\.json$/.test(base) && base === `${String(userId)}.json`;
    if (scope === 'users') return /^-?\d+\.json$/.test(base) || relative === 'secondBotSubscribers.json';
    if (scope === 'admins') return [
        'admins.json', 'admin-accounts.json', 'user-permissions.json',
        'blocked-users.json', 'runtime-constants.json', 'admin-auth.json'
    ].includes(base);
    if (scope === 'messages') {
        return (relative.startsWith('ai-details/') && relative.endsWith('.jsonl')) ||
            base === 'admin-messages.jsonl';
    }
    return false;
}

function isAllowedBackupPath(relative) {
    if (/^-?\d+\.json$/.test(relative)) return true;
    if (relative.startsWith('ai-details/')) return /^[a-zA-Z0-9._/-]+\.jsonl$/.test(relative);
    return new Set([
        'admins.json', 'admin-accounts.json', 'user-permissions.json',
        'blocked-users.json', 'runtime-constants.json', 'admin-auth.json',
        'secondBotSubscribers.json', 'admin-messages.jsonl', 'system-metrics.jsonl'
    ]).has(relative);
}

async function createBackup({ dataDirectory, scope = 'all', userId }) {
    const allowedScopes = new Set(['all', 'users', 'admins', 'messages', 'user']);
    if (!allowedScopes.has(scope)) throw new Error('Неизвестный тип резервной копии.');
    if (scope === 'user' && !/^-?\d+$/.test(String(userId || ''))) {
        throw new Error('Для личной резервной копии требуется корректный Telegram ID.');
    }
    const files = walkFiles(dataDirectory).filter(file => scopeMatches(file.relative, scope, userId));
    if (scope === 'user' && files.length !== 1) throw new Error('Не удалось найти конфигурацию текущего пользователя для экспорта.');
    const entries = [];
    const manifestFiles = [];
    let totalSize = 0;
    for (const file of files) {
        if (!isAllowedBackupPath(file.relative)) throw new Error(`Файл ${file.relative} не входит в поддерживаемую структуру резервной копии.`);
        const data = await fs.promises.readFile(file.abs);
        totalSize += data.length;
        if (totalSize > maxUncompressedBytes()) throw new Error('Суммарный размер данных превышает настроенный лимит распаковки.');
        entries.push({ name: `data/${file.relative}`, data });
        manifestFiles.push({ path: `data/${file.relative}`, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') });
    }
    const manifest = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        scope,
        ...(scope === 'user' ? { userId: String(userId) } : {}),
        createdAt: new Date().toISOString(),
        files: manifestFiles
    };
    entries.unshift({ name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2)) });
    const archive = createZip(entries);
    if (archive.length > maxArchiveBytes()) throw new Error('Сформированный ZIP-архив превышает настроенный лимит размера.');
    const filename = scope === 'user'
        ? `kufar-notify-user-${String(userId)}-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`
        : `kufar-notify-${scope}-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
    return { buffer: archive, filename, manifest };
}

async function inspectBackup(buffer) {
    const files = extractZip(buffer);
    const manifestBuffer = files.get('manifest.json');
    if (!manifestBuffer) throw new Error('В архиве отсутствует manifest.json. Это не резервная копия KUFAR NOTIFY.');
    let manifest;
    try { manifest = JSON.parse(manifestBuffer.toString('utf8')); }
    catch (_) { throw new Error('Файл manifest.json повреждён.'); }
    if (!manifest || manifest.format !== BACKUP_FORMAT) throw new Error('Формат резервной копии не распознан.');
    if (Number(manifest.version) !== BACKUP_VERSION) throw new Error(`Резервная копия версии ${manifest.version} несовместима с текущей версией ${BACKUP_VERSION}.`);
    if (!['all', 'users', 'admins', 'messages', 'user'].includes(manifest.scope)) throw new Error('В резервной копии указан неизвестный тип данных.');
    if (!Array.isArray(manifest.files) || manifest.files.length > maxArchiveEntries()) throw new Error('Манифест резервной копии содержит некорректный список файлов.');
    if (manifest.scope === 'user' && !/^-?\d+$/.test(String(manifest.userId || ''))) throw new Error('В личной резервной копии не указан корректный Telegram ID.');
    const expected = new Set();
    let totalSize = 0;
    for (const item of manifest.files) {
        if (!item || typeof item.path !== 'string' || !item.path.startsWith('data/')) throw new Error('В манифесте обнаружен некорректный путь файла.');
        if (expected.has(item.path)) throw new Error(`В манифесте повторяется путь: ${item.path}`);
        expected.add(item.path);
        const payload = files.get(item.path);
        if (!payload) throw new Error(`В архиве отсутствует файл ${item.path}.`);
        if (!Number.isSafeInteger(Number(item.size)) || payload.length !== Number(item.size)) throw new Error(`Размер файла ${item.path} не совпадает с манифестом.`);
        const sha = crypto.createHash('sha256').update(payload).digest('hex');
        if (sha !== item.sha256) throw new Error(`Проверка целостности файла ${item.path} не пройдена.`);
        const relative = item.path.slice('data/'.length);
        if (relative.split('/').some(part => !part || part === '.' || part === '..')) throw new Error(`Недопустимый путь ${item.path}.`);
        if (!isAllowedBackupPath(relative)) throw new Error(`Импорт файла ${relative} запрещён политикой безопасности.`);
        if (!scopeMatches(relative, manifest.scope, manifest.userId)) throw new Error(`Файл ${relative} не соответствует типу резервной копии ${manifest.scope}.`);
        if (relative.endsWith('.json')) {
            try {
                const parsed = JSON.parse(payload.toString('utf8'));
                if (!parsed || typeof parsed !== 'object') throw new Error('ожидался JSON-объект или массив');
            } catch (error) { throw new Error(`Файл ${relative} содержит некорректный JSON: ${error.message}`); }
        } else if (relative.endsWith('.jsonl')) {
            const lines = payload.toString('utf8').split('\n').filter(Boolean);
            for (let index = 0; index < lines.length; index++) {
                try {
                    const parsed = JSON.parse(lines[index]);
                    if (!parsed || typeof parsed !== 'object') throw new Error('ожидался JSON-объект или массив');
                } catch (error) { throw new Error(`Файл ${relative}, строка ${index + 1}: ${error.message}`); }
            }
        }
        totalSize += payload.length;
        if (totalSize > maxUncompressedBytes()) throw new Error('Суммарный размер данных превышает допустимый размер распаковки.');
    }
    if (manifest.scope === 'user' && manifest.files.length !== 1) throw new Error('Личная резервная копия должна содержать ровно один файл конфигурации.');
    for (const name of files.keys()) {
        if (name !== 'manifest.json' && !expected.has(name)) throw new Error(`В архиве найден неописанный файл ${name}.`);
    }
    return { files, manifest };
}

function scopeMatchesForPrune(relative, scope, userId) {
    return scopeMatches(relative, scope, userId) && isAllowedBackupPath(relative);
}

async function restoreBackup({ dataDirectory, buffer, createSafetyBackup = true, expectedUserId }) {
    const inspected = await inspectBackup(buffer);
    const { files, manifest } = inspected;
    if (manifest.scope === 'user' && String(manifest.userId) !== String(expectedUserId || '')) {
        throw new Error('Эта резервная копия относится к другому Telegram-пользователю. Восстановление запрещено.');
    }
    if (createSafetyBackup) {
        const snapshot = await createBackup({ dataDirectory, scope: 'all' });
        const backupDir = path.join(dataDirectory, 'backups', 'pre-restore');
        await fs.promises.mkdir(backupDir, { recursive: true });
        const backupPath = path.join(backupDir, snapshot.filename);
        await fs.promises.writeFile(backupPath, snapshot.buffer, { flag: 'wx', mode: 0o600 });
        const snapshots = [];
        for (const entry of await fs.promises.readdir(backupDir, { withFileTypes: true }).catch(() => [])) {
            if (!entry.isFile() || !entry.name.endsWith('.zip')) continue;
            const fullPath = path.join(backupDir, entry.name);
            const stat = await fs.promises.stat(fullPath).catch(() => null);
            if (stat) snapshots.push({ fullPath, mtime: stat.mtimeMs });
        }
        snapshots.sort((a, b) => b.mtime - a.mtime);
        await Promise.all(snapshots.slice(preRestoreRetentionCount()).map(item => fs.promises.rm(item.fullPath, { force: true })));
    }

    const staging = path.join(dataDirectory, `.restore-${process.pid}-${crypto.randomBytes(6).toString('hex')}`);
    const previousDirectory = path.join(staging, '.previous');
    const committed = [];
    try {
        await fs.promises.mkdir(staging, { recursive: true, mode: 0o700 });
        for (const item of manifest.files) {
            const relative = item.path.slice('data/'.length);
            const target = path.join(staging, relative);
            await fs.promises.mkdir(path.dirname(target), { recursive: true });
            await fs.promises.writeFile(target, files.get(item.path), { flag: 'wx', mode: 0o600 });
        }

        // For full/component snapshots, remove stale files in the restored scope.
        // Each existing file is first moved into staging so rollback remains possible.
        const incoming = new Set(manifest.files.map(item => item.path.slice('data/'.length)));
        const existing = walkFiles(dataDirectory).filter(file => scopeMatchesForPrune(file.relative, manifest.scope, manifest.userId));
        const affected = new Map();
        for (const file of existing) affected.set(file.relative, file.abs);
        for (const relative of incoming) affected.set(relative, path.join(dataDirectory, relative));

        let index = 0;
        for (const [relative, target] of affected) {
            const previous = path.join(previousDirectory, `${index++}-${relative.replace(/[^a-zA-Z0-9._/-]/g, '_')}`);
            await fs.promises.mkdir(path.dirname(previous), { recursive: true });
            let hadPrevious = false;
            try { await fs.promises.rename(target, previous); hadPrevious = true; }
            catch (error) { if (error.code !== 'ENOENT') throw error; }
            const staged = incoming.has(relative) ? path.join(staging, relative) : null;
            try {
                if (staged) {
                    await fs.promises.mkdir(path.dirname(target), { recursive: true });
                    await fs.promises.rename(staged, target);
                }
                committed.push({ target, previous: hadPrevious ? previous : null, installed: Boolean(staged) });
            } catch (error) {
                if (hadPrevious) await fs.promises.rename(previous, target).catch(() => {});
                throw error;
            }
        }
        return { restoredFiles: manifest.files.length, removedFiles: committed.filter(item => !item.installed && item.previous).length, scope: manifest.scope, createdAt: manifest.createdAt };
    } catch (error) {
        for (const item of committed.reverse()) {
            if (item.installed) await fs.promises.rm(item.target, { force: true }).catch(() => {});
            if (item.previous) {
                await fs.promises.mkdir(path.dirname(item.target), { recursive: true }).catch(() => {});
                await fs.promises.rename(item.previous, item.target).catch(() => {});
            }
        }
        throw error;
    } finally {
        await fs.promises.rm(staging, { recursive: true, force: true }).catch(() => {});
    }
}

module.exports = {
    BACKUP_FORMAT,
    BACKUP_VERSION,
    get PRE_RESTORE_RETENTION_COUNT() { return preRestoreRetentionCount(); },
    createZip,
    extractZip,
    createBackup,
    inspectBackup,
    restoreBackup
};
