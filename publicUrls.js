'use strict';

function cleanBaseUrl(value) {
    return String(value || '').trim().replace(/\/admin\/?$/i, '').replace(/\/+$/, '');
}

/** The application serves the admin UI and AI reports from the same HTTP origin. */
function getPublicBaseUrl(env = process.env) {
    return cleanBaseUrl(
        env.PUBLIC_BASE_URL ||
        env.RENDER_EXTERNAL_URL ||
        env.AI_REPORT_BASE_URL ||
        env.ADMIN_URL ||
        ''
    );
}

/** ADMIN_URL may be supplied either as the origin or as the full /admin URL. */
function getAdminPanelUrl(env = process.env) {
    // PUBLIC_BASE_URL is the canonical host. This keeps the panel and AI reports
    // on exactly one origin even if an old ADMIN_URL value points elsewhere.
    const base = getPublicBaseUrl(env);
    if (base) return `${base}/admin`;

    const configured = String(env.ADMIN_URL || '').trim().replace(/\/+$/, '');
    if (!configured) return '';
    return /\/admin$/i.test(configured) ? configured : `${configured}/admin`;
}

module.exports = { cleanBaseUrl, getPublicBaseUrl, getAdminPanelUrl };
