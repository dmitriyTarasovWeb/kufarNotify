'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ADMIN_SECURITY_LIMITS } = require('./constants');

function validateCredentials(username, password) {
    if (!ADMIN_SECURITY_LIMITS.USERNAME_PATTERN.test(username)) {
        throw new Error(`ADMIN_USERNAME должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_USERNAME_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_USERNAME_LENGTH} букв, цифр или символов _ . -.`);
    }
    if (password.length < ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH || password.length > ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH) {
        throw new Error(`ADMIN_PASSWORD должен содержать от ${ADMIN_SECURITY_LIMITS.MIN_PASSWORD_LENGTH} до ${ADMIN_SECURITY_LIMITS.MAX_PASSWORD_LENGTH} символов.`);
    }
}

function createPasswordHash(password) {
    const salt = crypto.randomBytes(ADMIN_SECURITY_LIMITS.PASSWORD_SALT_BYTES);
    const hash = crypto.scryptSync(password, salt, ADMIN_SECURITY_LIMITS.PASSWORD_HASH_BYTES);
    return { salt: salt.toString('hex'), hash: hash.toString('hex') };
}

function resetOwnerCredentials(dataDirectory, username, password) {
    validateCredentials(username, password);
    fs.mkdirSync(dataDirectory, { recursive: true });
    const accountsPath = path.join(dataDirectory, 'admin-accounts.json');
    let accounts = [];
    if (fs.existsSync(accountsPath)) {
        const parsed = JSON.parse(fs.readFileSync(accountsPath, 'utf8'));
        if (!Array.isArray(parsed)) throw new Error('admin-accounts.json должен содержать JSON-массив. Файл не изменён.');
        accounts = parsed;
    }

    const collision = accounts.find(account => account.role !== 'owner' && String(account.username).toLowerCase() === username.toLowerCase());
    if (collision) throw new Error('Такой логин уже занят другой учётной записью. Выберите уникальный ADMIN_USERNAME.');

    const ownerIndex = accounts.findIndex(account => account.role === 'owner');
    const owner = ownerIndex >= 0 ? accounts[ownerIndex] : {};
    const updatedOwner = {
        ...owner,
        username,
        role: 'owner',
        password: createPasswordHash(password),
        createdAt: owner.createdAt || new Date().toISOString(),
        mustChangePassword: false
    };
    if (ownerIndex >= 0) accounts[ownerIndex] = updatedOwner;
    else accounts.unshift(updatedOwner);

    const temporaryPath = `${accountsPath}.tmp-${process.pid}`;
    fs.writeFileSync(temporaryPath, JSON.stringify(accounts, null, 2), { mode: 0o600, flag: 'wx' });
    fs.renameSync(temporaryPath, accountsPath);
    try { fs.chmodSync(accountsPath, 0o600); } catch (_) { /* Windows may not support POSIX modes. */ }
    return { accountsPath, username };
}

module.exports = { resetOwnerCredentials, validateCredentials };
