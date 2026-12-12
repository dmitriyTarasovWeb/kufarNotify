'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanBaseUrl, getPublicBaseUrl, getAdminPanelUrl } = require('../publicUrls');

test('admin URL with /admin is supported without creating /admin/admin', () => {
    const env = {
        ADMIN_URL: ' https://panel.example.test/admin/ ',
        PUBLIC_BASE_URL: 'https://panel.example.test/',
        AI_REPORT_BASE_URL: 'https://old-host.example.test'
    };
    assert.equal(getAdminPanelUrl(env), 'https://panel.example.test/admin');
    assert.equal(getPublicBaseUrl(env), 'https://panel.example.test');
});

test('admin URL may be configured as the origin and will append /admin once', () => {
    assert.equal(getAdminPanelUrl({ ADMIN_URL: 'https://panel.example.test' }), 'https://panel.example.test/admin');
});

test('public URL falls back to ADMIN_URL and strips a trailing admin path', () => {
    assert.equal(getPublicBaseUrl({ ADMIN_URL: 'https://panel.example.test/admin' }), 'https://panel.example.test');
    assert.equal(cleanBaseUrl('https://panel.example.test///admin/'), 'https://panel.example.test');
});


test('PUBLIC_BASE_URL is the canonical domain for both the panel and AI reports', () => {
    const env = {
        PUBLIC_BASE_URL: 'https://primary.example.test',
        ADMIN_URL: 'https://old-panel.example.test/admin',
        AI_REPORT_BASE_URL: 'https://old-reports.example.test'
    };
    assert.equal(getAdminPanelUrl(env), 'https://primary.example.test/admin');
    assert.equal(getPublicBaseUrl(env), 'https://primary.example.test');
});
