'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const constants = require('../constants');

test('Kufar endpoints and polling cadence remain unchanged', () => {
    assert.equal(constants.API_PAGES_1_4, 'https://api.kufar.by/search-api/v2/search/rendered-paginated?cmp=0&lang=ru&size=172&sort=lst.d');
    assert.equal(constants.API_PAGE_TEMPLATE, 'https://api.kufar.by/search-api/v2/search/rendered-paginated?cmp=0&lang=ru&size=43&sort=lst.d&cursor=');
    assert.equal(constants.ADDITIONAL_PAGES_FOR_LOAD, 5);
    assert.equal(constants.CONCURRENCY, 6);
    assert.equal(constants.REGUEST_INTERVAL_START, 90);
    assert.equal(constants.REGUEST_INTERVAL_END, 110);

    const helpersSource = fs.readFileSync(path.join(__dirname, '..', 'helpers.js'), 'utf8');
    assert.match(helpersSource, /https:\/\/api\.kufar\.by\/search-api\/v2\/item\/\$\{objects\[i\]\.ad_id\}\/rendered/);
    assert.match(helpersSource, /fetch\(url,\s*\{\s*method:\s*'GET'/);
});
