(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const POLL_STORAGE_KEY = 'kn_chat_poll_sec';
  const THEME_STORAGE_KEY = 'kn_admin_theme';
  const READ_STORAGE_KEY = 'kn_chat_last_read';
  const DEFAULT_POLL_SEC = 10;

  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
  };

  const state = {
    csrf: '',
    user: null,
    users: [],
    selected: new Set(),
    activeTab: 'system',
    messages: [],
    activeChatId: null,
    activeChatMessages: [],
    chatSearch: '',
    usersSearch: '',
    pollSeconds: loadSavedPollSeconds(),
    pollTimer: null,
    isPollingChat: false,
    lastReadByChat: loadReadMap(),
    loginInfo: null,
    runtimeConstants: {}
  };

  const authLoading = $('#auth-loading');
  const loginView = $('#login-view');
  const appView = $('#app-view');
  const toastNode = $('#toast');
  let toastTimer = null;

  function loadSavedPollSeconds() {
    const stored = localStorage.getItem(POLL_STORAGE_KEY);
    if (stored === null || stored === '') return DEFAULT_POLL_SEC;
    const raw = Number(stored);
    if (Number.isFinite(raw) && raw >= 0 && raw <= 3600) return Math.floor(raw);
    return DEFAULT_POLL_SEC;
  }

  function loadReadMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(READ_STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveReadMap() {
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(state.lastReadByChat));
    } catch {}
  }

  function toMs(ts) {
    if (!ts) return 0;
    const n = new Date(ts).getTime();
    return Number.isFinite(n) ? n : 0;
  }

  function getUnreadCount(thread) {
    const chatId = String(thread.chatId);
    const readEntry = state.lastReadByChat[chatId];
    const lastReadMs = Number(readEntry?.ts || 0);
    const lastReadCount = Number(readEntry?.count || 0);

    if (Array.isArray(thread.messages) && thread.messages.length) {
      let unread = 0;
      for (let i = thread.messages.length - 1; i >= 0; i--) {
        const msg = thread.messages[i];
        if (msg.direction !== 'incoming') break;
        const msgMs = toMs(msg.timestamp);
        if (msgMs > lastReadMs || (msgMs === 0 && thread.count > lastReadCount)) {
          unread++;
        } else {
          break;
        }
      }
      if (unread > 0) return unread;
      if (thread.lastMessage?.direction === 'incoming' && Number(thread.count || 0) > lastReadCount && lastReadMs === 0) {
        return Math.max(1, Number(thread.count) - lastReadCount);
      }
      return 0;
    }

    if (thread.lastMessage?.direction !== 'incoming') return 0;
    const lastMsgMs = toMs(thread.lastMessage?.timestamp);
    if (lastMsgMs > lastReadMs || Number(thread.count || 0) > lastReadCount) {
      return Math.max(1, Number(thread.count || 1) - lastReadCount);
    }
    return 0;
  }

  function markChatAsRead(chatId, messagesOrThread) {
    const id = String(chatId);
    let latestMs = 0;
    let count = 0;

    if (Array.isArray(messagesOrThread)) {
      count = messagesOrThread.length;
      for (const m of messagesOrThread) {
        latestMs = Math.max(latestMs, toMs(m.timestamp));
      }
    } else if (messagesOrThread) {
      count = Number(messagesOrThread.count || 0);
      latestMs = toMs(messagesOrThread.lastMessage?.timestamp);
      if (Array.isArray(messagesOrThread.messages)) {
        for (const m of messagesOrThread.messages) {
          latestMs = Math.max(latestMs, toMs(m.timestamp));
        }
      }
    }

    const prev = state.lastReadByChat[id] || { ts: 0, count: 0 };
    state.lastReadByChat[id] = {
      ts: Math.max(Number(prev.ts || 0), latestMs, Date.now()),
      count: Math.max(Number(prev.count || 0), count)
    };
    saveReadMap();
    updateUnreadNavBadge();
  }

  function updateUnreadNavBadge() {
    const totalUnread = state.messages.reduce((sum, thread) => sum + getUnreadCount(thread), 0);
    const navBadge = $('#nav-messages-count');
    if (navBadge) {
      navBadge.textContent = String(totalUnread);
      navBadge.hidden = totalUnread === 0;
    }
  }

  function getCurrentTheme() {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
    const btn = $('#theme-toggle');
    if (btn) {
      btn.innerHTML = next === 'dark' ? ICONS.sun : ICONS.moon;
      const label = next === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-pressed', String(next === 'dark'));
    }
  }

  function initPasswordToggles() {
    $$('.password-toggle').forEach(btn => {
      if (!btn.innerHTML) btn.innerHTML = ICONS.eye;
    });
  }

  function resetPasswordFields() {
    $$('.password-field').forEach(wrap => {
      const input = wrap.querySelector('input');
      const btn = wrap.querySelector('.password-toggle');
      if (input) input.type = 'password';
      if (btn) {
        btn.innerHTML = ICONS.eye;
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', 'Показать пароль');
      }
    });
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));

  const prettyBytes = bytes => {
    if (!Number.isFinite(Number(bytes))) return '—';
    const base = Number(state.loginInfo?.fileSizeUnits?.BYTES_PER_KILOBYTE) || 1024;
    const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
    let value = Number(bytes);
    let index = 0;
    while (value >= base && index < units.length - 1) {
      value /= base;
      index++;
    }
    return `${value.toFixed(index ? 1 : 0)} ${units[index]}`;
  };

  const dateText = value => value ? new Date(value).toLocaleString('ru-RU') : '—';

  const shortTime = value => {
    if (!value) return '';
    const d = new Date(value);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    return sameDay
      ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  };

  const duration = seconds => {
    const n = Math.max(0, Math.floor(Number(seconds) || 0));
    const units = state.loginInfo?.timeUnits || {};
    const spm = Number(units.SECONDS_PER_MINUTE) || 60;
    const mph = Number(units.MINUTES_PER_HOUR) || 60;
    const hpd = Number(units.HOURS_PER_DAY) || 24;
    const sph = spm * mph;
    const spd = sph * hpd;
    const d = Math.floor(n / spd);
    const h = Math.floor((n % spd) / sph);
    const m = Math.floor((n % sph) / spm);
    const s = n % spm;
    const parts = [d ? `${d}д` : '', h ? `${h}ч` : '', m ? `${m}м` : ''].filter(Boolean);
    return parts.length ? parts.join(' ') : `${s}с`;
  };

  function toast(message, isError = false) {
    toastNode.textContent = message;
    toastNode.classList.toggle('error-toast', isError);
    toastNode.classList.add('visible');
    clearTimeout(toastTimer);
    const durationMs = Number(state.runtimeConstants.adminToastDurationMs ?? state.loginInfo?.adminToastDurationMs) || 3500;
    toastTimer = setTimeout(() => toastNode.classList.remove('visible'), durationMs);
  }

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !(options.body instanceof ArrayBuffer) && !(options.body instanceof Blob)) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.method && !['GET', 'HEAD'].includes(options.method.toUpperCase())) {
      headers['X-CSRF-Token'] = state.csrf;
    }
    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'same-origin',
      ...options,
      headers
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok) {
      let message = `Ошибка HTTP ${response.status}`;
      let code = '';
      if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        message = data.error || message;
        code = data.code || '';
      } else {
        message = (await response.text()).slice(0, 300) || message;
      }
      const error = new Error(message);
      error.status = response.status;
      error.code = code;
      if (response.status === 401 && state.user) {
        showLogin();
      }
      throw error;
    }
    if (contentType.includes('application/zip')) return response.blob();
    if (contentType.includes('application/json')) return response.json();
    return response.text();
  }

  function showAuthError(message = '') {
    const node = $('#login-error');
    node.textContent = message;
    node.hidden = !message;
  }

  function showAuthHint(message = '') {
    const node = $('#login-hint');
    node.textContent = message;
    node.hidden = !message;
  }

  function showLogin() {
    stopChatPolling();
    state.user = null;
    state.csrf = '';
    authLoading.hidden = true;
    appView.hidden = true;
    loginView.hidden = false;
    resetPasswordFields();
    const pwdInput = $('#login-form input[name="password"]');
    if (pwdInput) pwdInput.value = '';
  }

  function showApp(user) {
    state.user = user;
    authLoading.hidden = true;
    loginView.hidden = true;
    appView.hidden = false;
    $('#account-name').textContent = user.username;
    $('#role-chip').textContent = user.role === 'owner' ? 'owner' : 'admin';
    $('#admin-permission-note').textContent = user.role === 'owner'
      ? 'У вас есть права главного администратора.'
      : 'Создание и удаление учётных записей доступно только главному администратору.';
    $('#admin-create-form').hidden = user.role !== 'owner';
    if (user.mustChangePassword) {
      resetPasswordFields();
      $('#password-dialog').showModal();
      toast('Используется начальный пароль. Задайте новый пароль.');
      return;
    }
    selectTab(state.activeTab || 'system');
    loadMessages({ silent: true }).catch(() => {});
    startChatPolling();
  }

  function selectTab(name) {
    state.activeTab = name;
    $$('.nav-item[data-tab]').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === name));
    $$('.tab-panel').forEach(panel => { panel.hidden = panel.id !== `tab-${name}`; });
    const titles = {
      system: 'Обзор системы',
      users: 'Пользователи',
      messages: 'Сообщения',
      admins: 'Администрирование',
      constants: 'Константы',
      backups: 'Резервные копии'
    };
    $('#page-title').textContent = titles[name] || name;

    const loaders = {
      system: loadSystem,
      users: loadUsers,
      messages: () => loadMessages({ silent: false }),
      admins: loadAdmins,
      constants: loadConstants,
      backups: loadBackups
    };
    loaders[name]?.().catch(err => toast(err.message, true));
  }

  /* ================= SYSTEM ================= */
  async function loadSystem() {
    const [system, logs] = await Promise.all([api('/api/admin/system'), api('/api/admin/logs')]);
    const cards = [
      ['RAM процесса', prettyBytes(system.memory.rss)],
      ['Heap Node.js', prettyBytes(system.memory.heapUsed)],
      ['Свободная RAM', prettyBytes(system.memory.systemFree)],
      ['Данные приложения', prettyBytes(system.disk.dataSize)]
    ];
    $('#system-cards').innerHTML = cards
      .map(([label, value]) => `<div class="metric-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`)
      .join('');

    const items = [
      ['Версия Node.js', system.node],
      ['Операционная система', system.platform],
      ['Хост', system.hostname],
      ['PID процесса', system.pid],
      ['Процесс работает', duration(system.processUptimeSeconds)],
      ['Система работает', duration(system.systemUptimeSeconds)],
      ['CPU / потоков', system.cpuCount],
      ['Load average (1/5/15)', (system.loadAverage || []).map(x => Number(x).toFixed(2)).join(' / ')],
      ['Всего RAM', prettyBytes(system.memory.systemTotal)],
      ['Всего Heap', prettyBytes(system.memory.heapTotal)],
      ['Свободно на диске', prettyBytes(system.disk.free)],
      ['Объём файловой системы', prettyBytes(system.disk.total)]
    ];
    $('#system-details').innerHTML = items
      .map(([label, value]) => `<div class="detail-item"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`)
      .join('');

    $('#logs-table').innerHTML = logs.length
      ? logs.slice().reverse().map(row => `<tr>
          <td>${escapeHtml(dateText(row.timestamp))}</td>
          <td>${escapeHtml(prettyBytes(row.memoryRss))}</td>
          <td>${escapeHtml(prettyBytes(row.memoryHeap))}</td>
          <td>${escapeHtml(prettyBytes(row.freeMemory))}</td>
          <td>${escapeHtml(row.load1 ?? '—')}</td>
          <td>${escapeHtml(row.networkFailures ?? 0)} / ${escapeHtml(row.lastNetworkErrors ?? 0)}</td>
        </tr>`).join('')
      : '<tr><td colspan="6" class="empty">За последнюю неделю пока нет записей.</td></tr>';
  }

  /* ================= USERS ================= */
  async function loadUsers() {
    state.users = await api('/api/admin/users');
    const totalUsers = state.users.length;
    const activeUsers = state.users.filter(u => u.monitoring && !u.permissions.blocked).length;
    const aiUsers = state.users.filter(u => u.aiEnabled && u.permissions.aiAllowed).length;
    const blockedUsers = state.users.filter(u => u.permissions.blocked || u.ban).length;
    const totalFilters = state.users.reduce((sum, u) => sum + Number(u.filtersCount || 0), 0);

    $('#users-summary').innerHTML = [
      ['Пользователей', totalUsers],
      ['Мониторинг запущен', activeUsers],
      ['AI включён', aiUsers],
      ['Заблокировано', blockedUsers],
      ['Фильтров всего', totalFilters]
    ].map(([label, value]) => `<div class="metric-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');

    state.selected = new Set([...state.selected].filter(id => state.users.some(u => u.id === id)));
    renderUsersTable();
  }

  function renderUsersTable() {
    const query = state.usersSearch.trim().toLowerCase();
    const filtered = query
      ? state.users.filter(u =>
          String(u.name || '').toLowerCase().includes(query) ||
          String(u.username || '').toLowerCase().includes(query) ||
          String(u.id || '').toLowerCase().includes(query))
      : state.users;

    $('#users-table').innerHTML = filtered.length
      ? filtered.map(user => `<tr>
          <td><input type="checkbox" data-select-user="${escapeHtml(user.id)}" ${state.selected.has(user.id) ? 'checked' : ''}></td>
          <td>
            <button class="user-link" type="button" data-open-user="${escapeHtml(user.id)}">${escapeHtml(user.name)}</button>
            ${user.username ? `<div class="muted">@${escapeHtml(user.username)}</div>` : ''}
          </td>
          <td><code>${escapeHtml(user.id)}</code></td>
          <td>${escapeHtml(user.filtersCount)}</td>
          <td><span class="pill ${user.monitoring ? 'ok' : ''}">${user.ban ? 'Заблокирован' : user.monitoring ? 'Запущен' : 'Остановлен'}</span></td>
          <td><span class="pill ${user.aiEnabled ? 'ok' : user.aiAutoDisabled ? 'warn' : ''}">${user.aiAutoDisabled ? 'Проблемы' : user.aiEnabled ? 'Включён' : 'Выключен'}</span></td>
          <td><span class="pill ${user.permissions.blocked ? 'warn' : 'ok'}">${user.permissions.blocked ? 'Ограничен' : 'Активен'}</span></td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="empty">Пользователи не найдены.</td></tr>';

    $('#select-all').checked = filtered.length > 0 && filtered.every(u => state.selected.has(u.id));
    updateSelectionUi();
  }

  function exportUsersCsv() {
    const columns = ['Telegram ID', 'Имя', 'Username', 'Фильтров', 'Мониторинг', 'AI', 'AI-доступ', 'Аудит-доступ', 'Отчёт AI', 'Блокировка', 'Дата регистрации'];
    const rows = state.users.map(u => [
      u.id, u.name, u.username, u.filtersCount,
      u.monitoring ? 'Запущен' : 'Остановлен',
      u.aiEnabled ? 'Включён' : 'Выключен',
      u.permissions.aiAllowed, u.permissions.auditAllowed, u.permissions.aiReportAllowed,
      u.permissions.blocked || u.ban, u.createdAt || ''
    ]);
    const csvCell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [columns, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `kufar-notify-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function updateSelectionUi() {
    $('#selected-count').textContent = `Выбрано: ${state.selected.size}`;
    $('#bulk-block').disabled = state.selected.size === 0;
    $('#bulk-clear').disabled = state.selected.size === 0;
  }

  async function openUser(id) {
    const user = await api(`/api/admin/users/${encodeURIComponent(id)}`);
    const p = user.permissions;
    const filters = user.filters.length
      ? user.filters.map((f, idx) => `<div class="filter-card">
          <b>${idx + 1}. ${escapeHtml(f.name || f.categoryTxt || 'Фильтр')}</b><br>
          Категория: ${escapeHtml(f.categoryTxt || '—')}<br>
          Локация: ${escapeHtml(f.placeTxt || '—')}<br>
          Цена: ${escapeHtml(f.minPrice)}–${escapeHtml(f.maxPrice)} BYN<br>
          Включающие слова: ${escapeHtml(f.tags || '—')}<br>
          Исключающие слова: ${escapeHtml(f.excludeTags || '—')}
        </div>`).join('')
      : '<p class="muted">Фильтров нет.</p>';

    $('#user-dialog-content').innerHTML = `
      <div class="modal-head">
        <h2>${escapeHtml(user.name)} <span class="muted">#${escapeHtml(user.id)}</span></h2>
        <button type="button" class="modal-x" data-close="user-dialog" aria-label="Закрыть">×</button>
      </div>
      <div class="user-detail-grid">
        <div class="detail-item"><span>Мониторинг</span><b>${user.monitoring ? 'Запущен' : 'Остановлен'}</b></div>
        <div class="detail-item"><span>AI-фильтр</span><b>${user.aiEnabled ? 'Включён' : 'Выключен'}</b></div>
        <div class="detail-item"><span>Gemini-токены</span><b>${escapeHtml(user.aiTokensCount)} (скрыты)</b></div>
        <div class="detail-item"><span>Промпт</span><b>${user.aiPromptConfigured ? 'Настроен' : 'По умолчанию'}</b></div>
      </div>
      <h3>Доступы</h3>
      <div class="permission-list" data-perm-user="${escapeHtml(user.id)}">
        <label><input type="checkbox" data-permission="aiAllowed" ${p.aiAllowed ? 'checked' : ''}> AI доступен</label>
        <label><input type="checkbox" data-permission="auditAllowed" ${p.auditAllowed ? 'checked' : ''}> Бот-аудит доступен</label>
        <label><input type="checkbox" data-permission="aiReportAllowed" ${p.aiReportAllowed ? 'checked' : ''}> Отчёт AI доступен</label>
        <label><input type="checkbox" data-permission="blocked" ${p.blocked ? 'checked' : ''}> Заблокировать пользователя</label>
      </div>
      <h3>Фильтры</h3>
      ${filters}
      <details class="config-editor">
        <summary>Изменить конфигурацию (JSON)</summary>
        <p class="hint">Gemini-токены по соображениям безопасности не отображаются и не затрагиваются.</p>
        <form id="user-config-form" data-chat-id="${escapeHtml(user.id)}" class="stack-form">
          <textarea name="config" rows="12" spellcheck="false" required>${escapeHtml(JSON.stringify({
            filters: user.filters,
            aiCustomPrompt: user.aiCustomPrompt || '',
            aiSendRejected: user.aiSendRejected,
            aiShowExplanations: user.aiShowExplanations,
            aiPhotoCheckEnabled: user.aiPhotoCheckEnabled,
            aiContractPriceSoundEnabled: user.aiContractPriceSoundEnabled
          }, null, 2))}</textarea>
          <div class="modal-actions">
            <button class="primary" type="submit">Сохранить конфигурацию</button>
          </div>
        </form>
      </details>
      <h3>Написать пользователю</h3>
      <form id="user-message-form" data-chat-id="${escapeHtml(user.id)}" class="stack-form">
        <textarea name="text" rows="3" placeholder="Текст сообщения…" required></textarea>
        <div class="modal-actions">
          <button class="danger-outline" type="button" data-clear-user="${escapeHtml(user.id)}">Очистить данные</button>
          <button class="secondary" type="button" data-jump-chat="${escapeHtml(user.id)}">Открыть диалог</button>
          <button class="primary" type="submit">Отправить</button>
        </div>
      </form>`;

    const dialog = $('#user-dialog');
    if (!dialog.open) dialog.showModal();
  }

  /* ================= MESSAGES (MESSENGER) ================= */
  function userDisplayName(chatId) {
    const match = state.users.find(u => String(u.id) === String(chatId));
    if (match && match.name) return `${match.name} (${chatId})`;
    return `Пользователь ${chatId}`;
  }

  function updatePollUi() {
    const input = $('#chat-poll-interval');
    const status = $('#chat-poll-status');
    if (input && document.activeElement !== input) {
      input.value = String(state.pollSeconds);
    }
    if (status) {
      if (state.pollSeconds > 0) {
        status.textContent = `каждые ${state.pollSeconds} с`;
        status.classList.add('active');
      } else {
        status.textContent = 'выкл';
        status.classList.remove('active');
      }
    }
  }

  function stopChatPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function startChatPolling() {
    stopChatPolling();
    updatePollUi();
    if (state.pollSeconds <= 0 || !state.user) return;
    state.pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && state.user && !state.isPollingChat) {
        loadMessages({ silent: true }).catch(() => {});
      }
    }, state.pollSeconds * 1000);
  }

  async function loadMessages({ silent = false } = {}) {
    if (state.isPollingChat && silent) return;
    state.isPollingChat = true;
    try {
      const shouldFetchActive = state.activeTab === 'messages' && Boolean(state.activeChatId);
      const threadsPromise = api('/api/admin/messages');
      const activePromise = shouldFetchActive
        ? api(`/api/admin/messages/${encodeURIComponent(state.activeChatId)}`)
        : Promise.resolve(null);

      const [threads, activeMessages] = await Promise.all([threadsPromise, activePromise]);
      state.messages = threads;

      if (shouldFetchActive && Array.isArray(activeMessages)) {
        if (document.visibilityState === 'visible') {
          markChatAsRead(state.activeChatId, activeMessages);
        }
        renderActiveMessages(activeMessages, { scrollIfNearBottom: true });
      }

      updateUnreadNavBadge();
      if (state.activeTab === 'messages') {
        renderChatList();
      }
    } finally {
      state.isPollingChat = false;
    }
  }

  function renderChatList() {
    const q = state.chatSearch.trim().toLowerCase();
    const list = q
      ? state.messages.filter(t => {
          const name = userDisplayName(t.chatId).toLowerCase();
          const last = String(t.lastMessage?.text || '').toLowerCase();
          return name.includes(q) || String(t.chatId).toLowerCase().includes(q) || last.includes(q);
        })
      : state.messages;

    const container = $('#chat-list');
    if (!list.length) {
      container.innerHTML = `<div class="empty">${state.messages.length ? 'Ничего не найдено.' : 'Обращений пока нет.'}</div>`;
      return;
    }

    container.innerHTML = list.map(thread => {
      const active = String(thread.chatId) === String(state.activeChatId);
      const unread = active ? 0 : getUnreadCount(thread);
      const preview = thread.lastMessage?.text || 'Нет сообщений';
      const prefix = thread.lastMessage?.direction === 'outgoing' ? 'Вы: ' : '';
      return `<button type="button" class="chat-item ${active ? 'active' : ''} ${unread > 0 ? 'unread' : ''}" data-chat-id="${escapeHtml(thread.chatId)}">
        <div class="chat-item-top">
          <b>${escapeHtml(userDisplayName(thread.chatId))}</b>
          <time>${escapeHtml(shortTime(thread.lastMessage?.timestamp))}</time>
        </div>
        <div class="chat-item-bottom">
          <span class="chat-item-preview">${escapeHtml(prefix + preview)}</span>
          ${unread > 0 ? `<span class="chat-item-unread">${escapeHtml(unread)}</span>` : ''}
        </div>
      </button>`;
    }).join('');
  }

  async function selectChat(chatId) {
    state.activeChatId = String(chatId);
    state.activeChatMessages = [];
    $('#chat-shell').classList.add('has-active-chat');
    $('#chat-active-title').textContent = userDisplayName(chatId);
    $('#chat-active-sub').textContent = `Telegram ID: ${chatId}`;
    $('#chat-open-user').hidden = false;
    $('#chat-composer').hidden = false;
    $('#chat-messages').innerHTML = '<div class="empty">Загрузка сообщений…</div>';

    const thread = state.messages.find(t => String(t.chatId) === String(chatId));
    if (thread) markChatAsRead(chatId, thread);
    renderChatList();

    try {
      const messages = await api(`/api/admin/messages/${encodeURIComponent(chatId)}`);
      markChatAsRead(chatId, messages);
      renderChatList();
      renderActiveMessages(messages, { forceScroll: true });
      $('#chat-input').focus();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function messagesSignature(messages) {
    if (!messages.length) return '0';
    const last = messages[messages.length - 1];
    return `${messages.length}:${last.timestamp || ''}:${last.text || ''}`;
  }

  function renderActiveMessages(messages, { forceScroll = false, scrollIfNearBottom = false } = {}) {
    const container = $('#chat-messages');
    const prevSig = messagesSignature(state.activeChatMessages);
    const nextSig = messagesSignature(messages);
    if (!forceScroll && prevSig === nextSig && container.children.length > 0 && !container.querySelector('.empty')) {
      return;
    }

    const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 90;
    state.activeChatMessages = messages;

    if (!messages.length) {
      container.innerHTML = '<div class="empty">История сообщений пуста.</div>';
      return;
    }

    container.innerHTML = messages.map(item => {
      const isIncoming = item.direction === 'incoming';
      const sender = isIncoming ? 'Пользователь' : (item.sender || 'Администратор');
      return `<div class="msg-row ${isIncoming ? 'incoming' : 'outgoing'}">
        <div class="msg-bubble">${escapeHtml(item.text)}</div>
        <div class="msg-meta">${escapeHtml(sender)} · ${escapeHtml(dateText(item.timestamp))}</div>
      </div>`;
    }).join('');

    if (forceScroll || (scrollIfNearBottom && nearBottom)) {
      container.scrollTop = container.scrollHeight;
    }
  }

  /* ================= ADMINS / CONSTANTS / BACKUPS ================= */
  async function loadAdmins() {
    const admins = await api('/api/admin/admins');
    $('#admins-table').innerHTML = admins.map(item => `<tr>
      <td>${escapeHtml(item.username)}</td>
      <td><span class="pill ${item.role === 'owner' ? 'ok' : ''}">${item.role === 'owner' ? 'Главный администратор' : 'Администратор'}</span></td>
      <td>${escapeHtml(dateText(item.createdAt))}</td>
      <td>${escapeHtml(item.createdBy || '—')}</td>
      <td>${item.role === 'admin' && state.user.role === 'owner' ? `<button class="danger-outline" type="button" data-delete-admin="${escapeHtml(item.username)}">Удалить</button>` : ''}</td>
    </tr>`).join('');
  }

  async function loadConstants() {
    const constants = await api('/api/admin/constants');
    state.runtimeConstants = Object.fromEntries(
      constants.filter(item => item.editable !== false).map(item => [item.key, item.value])
    );
    const groups = new Map();
    for (const item of constants) {
      const section = item.section || (item.editable === false ? 'Технические константы' : 'Прочие параметры');
      if (!groups.has(section)) groups.set(section, []);
      groups.get(section).push(item);
    }

    $('#constants-list').innerHTML = [...groups.entries()].map(([section, items]) => {
      const rows = items.map(item => {
        if (item.editable === false) {
          const value = typeof item.value === 'string' ? item.value : JSON.stringify(item.value);
          return `<div class="constant-row readonly">
            <label>${escapeHtml(item.label)}<small class="muted">${escapeHtml(item.key)} · только чтение</small></label>
            <textarea rows="${String(value).length > 90 ? 3 : 1}" readonly disabled>${escapeHtml(value)}</textarea>
          </div>`;
        }
        const control = item.type === 'boolean'
          ? `<input type="checkbox" data-constant="${escapeHtml(item.key)}" ${item.value ? 'checked' : ''}>`
          : `<input type="number" data-constant="${escapeHtml(item.key)}" min="${item.min}" max="${item.max}" step="${item.type === 'number' ? 'any' : '1'}" value="${escapeHtml(item.value)}">`;
        return `<div class="constant-row">
          <label>${escapeHtml(item.label)}<small class="muted">${escapeHtml(item.key)} · от ${item.min} до ${item.max}</small></label>
          ${control}
        </div>`;
      }).join('');
      return `<section class="constant-group"><h3>${escapeHtml(section)}</h3><div class="constants-grid">${rows}</div></section>`;
    }).join('');
  }

  async function loadBackups() {
    const files = await api('/api/admin/backups');
    $('#backups-table').innerHTML = files.length
      ? files.map(item => `<tr>
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(dateText(item.createdAt))}</td>
          <td>${escapeHtml(prettyBytes(item.size))}</td>
        </tr>`).join('')
      : '<tr><td colspan="3" class="empty">Сохранённых архивов пока нет.</td></tr>';
  }

  async function exportBackup(scope) {
    const blob = await api('/api/admin/backups/export', { method: 'POST', body: JSON.stringify({ scope }) });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `kufar-notify-${scope}.zip`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast('Резервная копия сформирована.');
  }

  /* ================= AUTH FLOW ================= */
  async function loadLoginInfo() {
    try {
      state.loginInfo = await api('/api/admin/login-info');
      const info = state.loginInfo;
      if (info.cookieSecureForCurrentRequest && location.protocol !== 'https:') {
        showAuthHint('Сервер ожидает HTTPS-сессию, но страница открыта по HTTP.');
      } else if (info.ownerExists && info.configuredUsername && !info.configuredUsernameMatchesStoredOwner) {
        showAuthHint(`В ${info.accountStorePath} сохранён «${info.storedOwnerUsername}», а в .env указан другой ADMIN_USERNAME. Выполните npm run admin:reset.`);
      } else if (info.ownerExists && info.configuredPasswordPresent && info.configuredCredentialsMatchStoredOwner === false) {
        showAuthHint('Пароль ADMIN_PASSWORD в .env отличается от сохранённого. При необходимости выполните npm run admin:reset.');
      } else {
        showAuthHint('');
      }
    } catch {
      showAuthHint('');
    }
  }

  async function checkSession() {
    try {
      const user = await api('/api/admin/me');
      state.csrf = user.csrf || '';
      showApp(user);
    } catch (error) {
      showLogin();
      await loadLoginInfo();
      if (error && error.status && error.status !== 401) {
        showAuthError(`Не удалось проверить сессию (HTTP ${error.status}): ${error.message}`);
      } else if (error && !error.status) {
        showAuthError(`Нет связи с сервером: ${error.message}`);
      }
    }
  }

  $('#login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const submitBtn = formEl.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Вход…';
    showAuthError('');

    const form = new FormData(formEl);
    try {
      const result = await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username: form.get('username'), password: form.get('password') })
      });
      state.csrf = result.csrf || '';

      const session = await api('/api/admin/me');
      state.csrf = session.csrf || state.csrf;
      showApp(session);
    } catch (error) {
      state.csrf = '';
      if (error.code === 'ADMIN_CREDENTIALS_STALE') {
        showAuthError(`Данные совпадают с .env, но отличаются от сохранённой записи «${state.loginInfo?.storedOwnerUsername || 'owner'}». Выполните npm run admin:reset.`);
      } else if (error.status === 401 && error.message && !/Неверный логин/i.test(error.message)) {
        showAuthError('Сессия не сохранилась (проверьте HTTPS / cookie).');
      } else {
        showAuthError(error.message || 'Неверный логин или пароль.');
      }
      await loadLoginInfo();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  /* ================= EVENTS ================= */
  $('#theme-toggle').addEventListener('click', () => {
    const current = getCurrentTheme();
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  document.addEventListener('click', event => {
    const toggleBtn = event.target.closest('.password-toggle');
    if (toggleBtn) {
      const input = toggleBtn.closest('.password-field')?.querySelector('input');
      if (input) {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        toggleBtn.innerHTML = show ? ICONS.eyeOff : ICONS.eye;
        toggleBtn.setAttribute('aria-pressed', String(show));
        toggleBtn.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
      }
      return;
    }

    const closeBtn = event.target.closest('[data-close]');
    if (closeBtn) {
      $(`#${closeBtn.dataset.close}`)?.close();
    }
    if (event.target instanceof HTMLDialogElement) {
      event.target.close();
    }
  });

  $('#navigation').addEventListener('click', event => {
    const btn = event.target.closest('[data-tab]');
    if (btn) selectTab(btn.dataset.tab);
  });

  $('#refresh-button').addEventListener('click', () => selectTab(state.activeTab));
  $('#users-refresh').addEventListener('click', () => loadUsers().catch(err => toast(err.message, true)));
  $('#users-export').addEventListener('click', exportUsersCsv);
  $('#users-search').addEventListener('input', event => {
    state.usersSearch = event.target.value;
    renderUsersTable();
  });

  $('#backups-refresh').addEventListener('click', () => loadBackups().catch(err => toast(err.message, true)));
  $('#logout-button').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST', body: '{}' }); } catch {}
    showLogin();
    loadLoginInfo();
  });

  $('#password-button').addEventListener('click', () => {
    $('#password-error').hidden = true;
    $('#password-form').reset();
    resetPasswordFields();
    $('#password-dialog').showModal();
  });

  $('#password-form').addEventListener('submit', async event => {
    event.preventDefault();
    const errNode = $('#password-error');
    errNode.hidden = true;
    const form = new FormData(event.currentTarget);
    try {
      await api('/api/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: form.get('currentPassword'),
          newPassword: form.get('newPassword')
        })
      });
      $('#password-dialog').close();
      showLogin();
      toast('Пароль изменён. Войдите с новым паролем.');
    } catch (error) {
      errNode.textContent = error.message;
      errNode.hidden = false;
    }
  });

  $('#users-table').addEventListener('change', event => {
    const input = event.target.closest('[data-select-user]');
    if (!input) return;
    if (input.checked) state.selected.add(input.dataset.selectUser);
    else state.selected.delete(input.dataset.selectUser);
    updateSelectionUi();
  });

  $('#select-all').addEventListener('change', event => {
    const checked = event.target.checked;
    $$('[data-select-user]').forEach(input => {
      input.checked = checked;
      if (checked) state.selected.add(input.dataset.selectUser);
      else state.selected.delete(input.dataset.selectUser);
    });
    updateSelectionUi();
  });

  $('#users-table').addEventListener('click', event => {
    const btn = event.target.closest('[data-open-user]');
    if (btn) openUser(btn.dataset.openUser).catch(err => toast(err.message, true));
  });

  async function bulk(action) {
    if (!state.selected.size) return;
    const msg = action === 'block'
      ? 'Заблокировать выбранных пользователей?'
      : 'Полностью очистить данные выбранных пользователей? Это действие нельзя отменить.';
    if (!confirm(msg)) return;
    await api('/api/admin/users/bulk', { method: 'POST', body: JSON.stringify({ action, ids: [...state.selected] }) });
    state.selected.clear();
    await loadUsers();
    toast('Групповое действие выполнено.');
  }

  $('#bulk-block').addEventListener('click', () => bulk('block').catch(err => toast(err.message, true)));
  $('#bulk-clear').addEventListener('click', () => bulk('clear').catch(err => toast(err.message, true)));

  $('#user-dialog-content').addEventListener('change', async event => {
    const checkbox = event.target.closest('[data-permission]');
    if (!checkbox) return;
    const chatId = checkbox.closest('[data-perm-user]')?.dataset.permUser;
    if (!chatId) return;
    try {
      await api(`/api/admin/users/${encodeURIComponent(chatId)}/access`, {
        method: 'PATCH',
        body: JSON.stringify({ [checkbox.dataset.permission]: checkbox.checked })
      });
      toast('Права пользователя обновлены.');
    } catch (error) {
      checkbox.checked = !checkbox.checked;
      toast(error.message, true);
    }
  });

  $('#user-dialog-content').addEventListener('submit', async event => {
    const configForm = event.target.closest('#user-config-form');
    if (configForm) {
      event.preventDefault();
      try {
        const config = JSON.parse(new FormData(configForm).get('config'));
        await api(`/api/admin/users/${encodeURIComponent(configForm.dataset.chatId)}/config`, {
          method: 'PATCH',
          body: JSON.stringify(config)
        });
        toast('Конфигурация сохранена.');
        await openUser(configForm.dataset.chatId);
      } catch (error) {
        toast(error instanceof SyntaxError ? 'Некорректный JSON.' : error.message, true);
      }
      return;
    }

    const msgForm = event.target.closest('#user-message-form');
    if (msgForm) {
      event.preventDefault();
      try {
        await api(`/api/admin/users/${encodeURIComponent(msgForm.dataset.chatId)}/message`, {
          method: 'POST',
          body: JSON.stringify({ text: new FormData(msgForm).get('text') })
        });
        toast('Сообщение отправлено.');
        msgForm.reset();
      } catch (error) {
        toast(error.message, true);
      }
    }
  });

  $('#user-dialog-content').addEventListener('click', async event => {
    const clearBtn = event.target.closest('[data-clear-user]');
    if (clearBtn) {
      if (!confirm('Полностью очистить конфигурацию этого пользователя?')) return;
      try {
        await api(`/api/admin/users/${encodeURIComponent(clearBtn.dataset.clearUser)}/clear`, { method: 'POST', body: '{}' });
        $('#user-dialog').close();
        await loadUsers();
        toast('Данные пользователя очищены.');
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    const jumpBtn = event.target.closest('[data-jump-chat]');
    if (jumpBtn) {
      const chatId = jumpBtn.dataset.jumpChat;
      $('#user-dialog').close();
      selectTab('messages');
      selectChat(chatId);
    }
  });

  /* Chat events */
  $('#messages-refresh').addEventListener('click', () => loadMessages({ silent: false }).catch(err => toast(err.message, true)));

  $('#chat-search').addEventListener('input', event => {
    state.chatSearch = event.target.value;
    renderChatList();
  });

  $('#chat-list').addEventListener('click', event => {
    const item = event.target.closest('[data-chat-id]');
    if (item) selectChat(item.dataset.chatId);
  });

  $('#chat-back-btn').addEventListener('click', () => {
    $('#chat-shell').classList.remove('has-active-chat');
  });

  $('#chat-open-user').addEventListener('click', () => {
    if (state.activeChatId) {
      openUser(state.activeChatId).catch(err => toast(err.message, true));
    }
  });

  $('#chat-poll-interval').addEventListener('change', event => {
    let val = Math.floor(Number(event.target.value));
    if (!Number.isFinite(val) || val < 0) val = DEFAULT_POLL_SEC;
    if (val > 0 && val < 2) val = 2;
    if (val > 3600) val = 3600;
    state.pollSeconds = val;
    event.target.value = String(val);
    localStorage.setItem(POLL_STORAGE_KEY, String(val));
    startChatPolling();
  });

  $('#chat-input').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      $('#chat-composer').requestSubmit();
    }
  });

  $('#chat-composer').addEventListener('submit', async event => {
    event.preventDefault();
    if (!state.activeChatId) return;
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    const btn = event.currentTarget.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await api('/api/admin/messages', {
        method: 'POST',
        body: JSON.stringify({ chatId: state.activeChatId, text })
      });
      input.value = '';
      await loadMessages({ silent: false });
      const container = $('#chat-messages');
      container.scrollTop = container.scrollHeight;
    } catch (error) {
      toast(error.message, true);
    } finally {
      btn.disabled = false;
      input.focus();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.user) {
      loadMessages({ silent: true }).catch(() => {});
    }
  });

  /* Admins, Constants, Backups */
  $('#admin-create-form').addEventListener('submit', async event => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ username: form.get('username'), password: form.get('password') })
      });
      formEl.reset();
      resetPasswordFields();
      await loadAdmins();
      toast('Учётная запись создана.');
    } catch (error) {
      toast(error.message, true);
    }
  });

  $('#admins-table').addEventListener('click', async event => {
    const btn = event.target.closest('[data-delete-admin]');
    if (!btn || !confirm(`Удалить администратора ${btn.dataset.deleteAdmin}?`)) return;
    try {
      await api(`/api/admin/admins/${encodeURIComponent(btn.dataset.deleteAdmin)}`, { method: 'DELETE' });
      await loadAdmins();
      toast('Учётная запись удалена.');
    } catch (error) {
      toast(error.message, true);
    }
  });

  $('#save-constants').addEventListener('click', async () => {
    const values = {};
    $$('[data-constant]').forEach(input => {
      values[input.dataset.constant] = input.type === 'checkbox' ? input.checked : Number(input.value);
    });
    try {
      await api('/api/admin/constants', { method: 'PUT', body: JSON.stringify({ values }) });
      Object.assign(state.runtimeConstants, values);
      toast('Константы сохранены и применены.');
    } catch (error) {
      toast(error.message, true);
    }
  });

  $$('[data-export]').forEach(btn => {
    btn.addEventListener('click', () => exportBackup(btn.dataset.export).catch(err => toast(err.message, true)));
  });

  $('#restore-form').addEventListener('submit', async event => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const file = form.get('backup');
    if (!(file instanceof File) || !file.size) return toast('Выберите ZIP-файл.', true);
    if (!form.get('confirm') || !confirm('Создать защитную копию и применить загруженный архив?')) return;
    const submitBtn = formEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const result = await api('/api/admin/backups/restore', {
        method: 'POST',
        body: await file.arrayBuffer(),
        headers: {
          'Content-Type': 'application/zip',
          'X-Confirm-Restore': 'true',
          'X-CSRF-Token': state.csrf
        }
      });
      formEl.reset();
      toast(`Восстановлено файлов: ${result.restoredFiles}.`);
      try {
        await loadBackups();
      } catch (err) {
        if (err.status !== 401) toast(err.message, true);
      }
    } catch (error) {
      toast(error.message, true);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  initPasswordToggles();
  applyTheme(getCurrentTheme());
  updatePollUi();
  checkSession();
})();