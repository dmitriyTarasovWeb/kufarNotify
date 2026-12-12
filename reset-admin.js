'use strict';

require('dotenv').config();
const path = require('path');
const { resetOwnerCredentials } = require('./adminCredentials');
const { DIRECTORY_PATH } = require('./constants');

try {
    const username = String(process.env.ADMIN_USERNAME || '').trim();
    const password = String(process.env.ADMIN_PASSWORD || '');
    if (!username || !password) throw new Error('Сначала задайте ADMIN_USERNAME и ADMIN_PASSWORD в .env.');
    const dataDirectory = path.resolve(process.env.DATA_DIRECTORY || DIRECTORY_PATH);
    const result = resetOwnerCredentials(dataDirectory, username, password);
    console.log(`Учётная запись главного администратора обновлена: ${result.username}`);
    console.log(`Файл учётных записей: ${result.accountsPath}`);
    console.log('Пароль не выводится в консоль. Перезапустите приложение и войдите с данными из .env.');
} catch (error) {
    console.error(`Сброс учётной записи не выполнен: ${error.message}`);
    process.exitCode = 1;
}
