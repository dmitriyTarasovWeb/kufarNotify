'use strict';

const escapeHtml = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const { getRuntimeNumber } = require('./runtimeConstants');
const { FILTER_WIZARD_TOTAL_STEPS, FILTER_CATEGORY_EDIT_TOTAL_STEPS } = require('./constants');
const runtime = (key, fallback) => getRuntimeNumber(key, fallback);
const getFilterName = (filter, index) => String(filter.name || '').trim() || `${filter.categoryTxt || 'Фильтр'} №${index + 1}`;
const toKeyboard = rows => ({ reply_markup: { inline_keyboard: rows } });

function createUiController({
    bot,
    getUser,
    saveUser,
    isAdmin,
    isOwner,
    adminUrl,
    appVersion,
    contactInfo,
    showAiPanel,
    getAuditStatus,
    setAuditEnabled,
    getAuditBotLink,
    exportBackup,
    importBackup,
    confirmImportBackup,
    canViewAiReport,
    getMaxFilters = () => runtime('maxFiltersPerUser'),
    getSuccessNoticeDuration = () => runtime('successNoticeDurationMs')
}) {
    const navigation = new Map();
    const menuMessageIds = new Map();
    const inputStates = new Map();

    const stackFor = chatId => {
        const key = String(chatId);
        if (!navigation.has(key)) navigation.set(key, [{ type: 'main' }]);
        return navigation.get(key);
    };

    const currentMessageId = chatId => menuMessageIds.get(String(chatId));

    async function render(chatId, text, rows, messageId = currentMessageId(chatId)) {
        const options = { chat_id: chatId, message_id: messageId, parse_mode: 'HTML', ...toKeyboard(rows || []) };
        if (messageId) menuMessageIds.set(String(chatId), messageId);
        if (messageId) {
            try {
                await bot.editMessageText(text, options);
                return messageId;
            } catch (error) {
                const message = String(error && error.message || '');
                if (!/message is not modified/i.test(message)) {
                    // A deleted/old Telegram message must not block navigation.
                } else {
                    return messageId;
                }
            }
        }
        const sent = await bot.sendMessage(chatId, text, { parse_mode: 'HTML', ...toKeyboard(rows || []) });
        menuMessageIds.set(String(chatId), sent.message_id);
        return sent.message_id;
    }

    function updateMessageId(chatId, messageId) {
        if (messageId) menuMessageIds.set(String(chatId), messageId);
    }

    async function renderTransientSuccess(chatId, text, messageId, renderDestination) {
        const statusMessageId = await render(chatId, text, [], messageId);
        const duration = Math.max(1, Number(getSuccessNoticeDuration()) || runtime('successNoticeDurationMs'));
        await new Promise(resolve => setTimeout(resolve, duration));
        return renderDestination(statusMessageId);
    }

    async function renderCurrent(chatId, messageId) {
        updateMessageId(chatId, messageId);
        const stack = stackFor(chatId);
        const screen = stack[stack.length - 1] || { type: 'main' };
        const user = getUser(chatId);
        if (!user) return;

        switch (screen.type) {
            case 'main': return showMain(chatId, user, messageId);
            case 'filters': return showFilters(chatId, user, messageId);
            case 'filter-detail': return showFilterDetail(chatId, user, screen.index, messageId);
            case 'filter-delete': return showDeleteConfirmation(chatId, user, screen.index, messageId);
            case 'filter-edit': return showFilterEdit(chatId, user, screen.index, messageId);
            case 'settings': return showSettings(chatId, messageId);
            case 'about': return showAbout(chatId, messageId);
            case 'help': return showHelp(chatId, messageId);
            case 'ai':
                if (typeof showAiPanel === 'function') return showAiPanel(chatId, user, messageId);
                return showMain(chatId, user, messageId);
            case 'audit': return showAudit(chatId, messageId);
            case 'category-picker': {
                const categories = require('./telegramBtn.js').categoriesButtons;
                return render(chatId, `<b>ШАГ 1 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Категория и локация</b>\n\nВыберите категорию, затем подкатегорию и регион.`, [
                    ...categories,
                    [{ text: '⬅️ Назад', callback_data: 'ui:back' }]
                ], messageId);
            }
            default: return showMain(chatId, user, messageId);
        }
    }

    async function go(chatId, screen, messageId) {
        updateMessageId(chatId, messageId);
        stackFor(chatId).push(screen);
        return renderCurrent(chatId, messageId);
    }

    async function back(chatId, messageId) {
        updateMessageId(chatId, messageId);
        const stack = stackFor(chatId);
        if (stack.length > 1) stack.pop();
        inputStates.delete(String(chatId));
        const user = getUser(chatId);
        if (user) {
            user.isFilterActive = false;
            if (user.menuFlow === 'create-filter') user.menuFlow = '';
        }
        return renderCurrent(chatId, messageId);
    }

    async function showMain(chatId, user, messageId, newMessage = false) {
        if (newMessage) {
            navigation.set(String(chatId), [{ type: 'main' }]);
            inputStates.delete(String(chatId));
            menuMessageIds.delete(String(chatId));
            messageId = undefined;
        }
        const filterCount = Array.isArray(user.filters) ? user.filters.length : 0;
        const monitoring = (user.ban || user.adminBlocked)
            ? '🔒 Заблокирован'
            : (user.statusText === user.statusesTxtObj.monitoringOn ? '🟢 Запущен' : '⏸️ Остановлен');
        const hasKeys = Array.isArray(user.aiApiKeys) ? user.aiApiKeys.length > 0 : Boolean(user.aiApiKey);
        const aiStatus = user.aiAutoDisabled
            ? '⚠️ Проблемы'
            : (hasKeys && user.aiFilterEnabled ? '🟢 Запущен' : '⏸️ Остановлен');
        const text = `<b>KUFAR NOTIFY</b>\n\n<b>Мониторинг:</b> ${monitoring}\n<b>AI:</b> ${aiStatus}\n<b>Фильтров:</b> ${filterCount}`;
        const rows = [];
        if (filterCount > 0) rows.push([{ text: user.statusText === user.statusesTxtObj.monitoringOn ? '⏸ Остановить мониторинг' : '▶️ Запустить мониторинг', callback_data: 'ui:monitor' }]);
        rows.push([{ text: `🔎 Мои фильтры (${filterCount})`, callback_data: 'ui:filters' }]);
        if (filterCount > 0) rows.push([{ text: '🤖 AI-фильтр', callback_data: 'ui:ai' }]);
        rows.push([{ text: '⚙️ Настройки', callback_data: 'ui:settings' }, { text: '📖 Как пользоваться', callback_data: 'ui:help' }]);
        if (isAdmin(chatId) && adminUrl) rows.push([{ text: '🛠 Админ-панель', url: adminUrl }]);
        return render(chatId, text, rows, messageId);
    }

    async function showFilters(chatId, user, messageId) {
        const filters = Array.isArray(user.filters) ? user.filters : [];
        const text = `<b>Мои фильтры</b>\n\n${filters.length ? 'Выберите фильтр для просмотра и редактирования.' : 'Фильтров пока нет. Создайте первый фильтр, чтобы включить мониторинг.'}`;
        const rows = filters.map((filter, index) => [{
            text: `${index + 1}. ${getFilterName(filter, index)}`.slice(0, runtime('maxFilterNameLength')),
            callback_data: `ui:filter:view:${index}`
        }]);
        if (filters.length < getMaxFilters()) rows.push([{ text: '➕ Добавить фильтр', callback_data: 'ui:filter:add' }]);
        rows.push([{ text: '⬅️ Назад', callback_data: 'ui:back' }]);
        return render(chatId, text, rows, messageId);
    }

    async function showFilterDetail(chatId, user, index, messageId) {
        const filter = user.filters && user.filters[index];
        if (!filter) return showFilters(chatId, user, messageId);
        const text = `<b>Фильтр ${index + 1}: ${escapeHtml(getFilterName(filter, index))}</b>\n\n` +
            `<b>Категория:</b> ${escapeHtml(filter.categoryTxt || '—')}\n` +
            `<b>Локация:</b> ${escapeHtml(filter.placeTxt || '—')}\n` +
            `<b>Цена:</b> ${escapeHtml(filter.minPrice ?? 0)}–${escapeHtml(filter.maxPrice ?? 0)} BYN\n` +
            `<b>Включающие слова:</b> ${escapeHtml(filter.tags || '—')}\n` +
            `<b>Исключающие слова:</b> ${escapeHtml(filter.excludeTags || '—')}`;
        return render(chatId, text, [
            [{ text: '✏️ Изменить', callback_data: `ui:filter:edit:${index}` }, { text: '🗑 Удалить', callback_data: `ui:filter:delete:${index}` }],
            [{ text: '⬅️ Назад', callback_data: 'ui:back' }]
        ], messageId);
    }

    async function showDeleteConfirmation(chatId, user, index, messageId) {
        const filter = user.filters && user.filters[index];
        if (!filter) return showFilters(chatId, user, messageId);
        return render(chatId,
            `<b>Удаление фильтра</b>\n\nВы действительно хотите удалить фильтр «${escapeHtml(getFilterName(filter, index))}»? Действие нельзя отменить.`,
            [
                [{ text: '✅ Да, удалить', callback_data: `ui:filter:delete-confirm:${index}` }],
                [{ text: '❌ Нет, оставить', callback_data: 'ui:back' }]
            ], messageId);
    }

    async function showFilterEdit(chatId, user, index, messageId) {
        if (!user.filters || !user.filters[index]) return showFilters(chatId, user, messageId);
        return render(chatId,
            '<b>Изменение фильтра</b>\n\nВыберите поле, которое хотите изменить.',
            [
                [{ text: 'Название', callback_data: `ui:filter:field:${index}:name` }],
                [{ text: 'Категория и локация', callback_data: `ui:filter:field:${index}:category` }],
                [{ text: 'Ценовой диапазон', callback_data: `ui:filter:field:${index}:price` }],
                [{ text: 'Включающие слова', callback_data: `ui:filter:field:${index}:include` }],
                [{ text: 'Исключающие слова', callback_data: `ui:filter:field:${index}:exclude` }],
                [{ text: '⬅️ Назад', callback_data: 'ui:back' }]
            ], messageId);
    }

    async function showSettings(chatId, messageId) {
        return render(chatId, '<b>Настройки</b>\n\nЭкспортируйте резервную копию или восстановите конфигурацию из ранее сохранённого файла. Импорт сначала проверяет архив и не применяет данные при ошибке проверки.', [
            [{ text: '📤 Экспорт моей конфигурации', callback_data: 'ui:export:user' }],
            [{ text: '📥 Импорт конфигурации', callback_data: 'ui:import' }],
            [{ text: 'ℹ️ О приложении', callback_data: 'ui:about' }],
            [{ text: '⬅️ Назад', callback_data: 'ui:back' }]
        ], messageId);
    }

    async function showAbout(chatId, messageId) {
        return render(chatId,
            `<b>О приложении</b>\n\n<b>KUFAR NOTIFY</b> — мониторинг объявлений Kufar по пользовательским фильтрам с дополнительной AI-оценкой Gemini.\n<b>Версия:</b> ${escapeHtml(appVersion || '2.0.0')}\n<b>Контакты:</b> ${escapeHtml(contactInfo || 'Не указаны')}`,
            [[{ text: '⬅️ Назад', callback_data: 'ui:back' }]], messageId);
    }

    async function showHelp(chatId, messageId) {
        const text = `<b>Как пользоваться KUFAR NOTIFY</b>\n\n` +
            `<b>1. Создайте фильтр</b>\nОткройте «Мои фильтры» → «Добавить фильтр». Выберите категорию и локацию, затем задайте минимальную и максимальную цену, включающие и исключающие слова. Для поиска по всей категории вместо включающих слов укажите точку.\n\n` +
            `<b>2. Запустите мониторинг</b>\nВернитесь в главное меню и нажмите «Запустить мониторинг». При большом количестве совпадений система может временно приостановить отправку — в таком случае сузьте фильтры.\n\n` +
            `<b>3. Настройте AI</b>\nВ разделе «AI-фильтр» добавьте Gemini API-токен и собственный промпт. После этого включите AI и настройте отправку отклонённых объявлений, пояснения и проверку по фото.\n\n` +
            `<b>4. Дополнительный бот-аудит</b>\nОн показывает объявления, прошедшие обычные фильтры, включая отклонённые AI. Уведомления второго бота можно отключить в Telegram, не теряя историю сообщений.\n\n` +
            `<b>5. Резервные копии</b>\nВ настройках доступен экспорт/импорт конфигурации. Полные резервные копии и историю сообщений администратор может выгружать из админ-панели.`;
        return render(chatId, text, [[{ text: '⬅️ Назад', callback_data: 'ui:back' }]], messageId);
    }

    async function showAudit(chatId, messageId) {
        const status = await getAuditStatus(chatId);
        if (status.allowed === false) {
            return render(chatId, '<b>Бот-аудит</b>\n\nДоступ к боту-аудиту ограничен администратором.', [[{ text: '⬅️ Назад', callback_data: 'ui:back' }]], messageId);
        }
        const connectInstruction = status.everStarted
            ? ''
            : '\n\n<b>Важно:</b> нажмите «Перейти к боту-аудиту», а в открывшемся Telegram-чате обязательно нажмите <b>Start</b> или отправьте <code>/start</code>. Пока вы не запустите второй бот, Telegram не разрешит ему отправлять вам сообщения.';
        let text = `<b>Бот-аудит</b>\n\nСтатус: <b>${status.everStarted ? (status.enabled ? '🟢 Запущен' : '⏸️ Остановлен') : 'Не подключён'}</b>\n\nБот-аудит отправляет объявления, прошедшие обычные фильтры, даже если AI их отклонил. Повторный запрос Gemini не выполняется.${connectInstruction}`;
        const rows = [];
        if (!status.everStarted) {
            const url = await getAuditBotLink().catch(() => null);
            if (url) rows.push([{ text: 'Перейти к боту-аудиту', url }]);
        } else {
            rows.push([{ text: status.enabled ? '⏸️ Выключить' : '▶️ Включить', callback_data: 'ui:audit:toggle' }]);
        }
        rows.push([{ text: '⬅️ Назад', callback_data: 'ui:back' }]);
        return render(chatId, text, rows, messageId);
    }

    async function beginFilterWizard(chatId, user, messageId) {
        if (!user || user.ban) {
            if (user && user.ban) await bot.sendMessage(chatId, 'Мониторинг заблокирован до окончания ограничения. Создание фильтра доступно после снятия ограничения.');
            return;
        }
        if (user.filters.length >= getMaxFilters()) {
            await bot.sendMessage(chatId, `Достигнут лимит в ${getMaxFilters()} фильтров. Сначала удалите ненужный фильтр.`);
            return;
        }
        const draft = {
            placeTxt: user.placeTxt || '—', state: user.state || '', town: user.town || '',
            categoryTxt: user.categoryTxt || '', category: user.category || '', subCategory: user.subCategory || '',
            minPrice: 0, maxPrice: 0, tags: '', excludeTags: '', name: ''
        };
        inputStates.set(String(chatId), { type: 'create-filter', step: 1, draft, messageId });
        user.isFilterActive = true;
        await promptFilterStep(chatId, inputStates.get(String(chatId)), messageId);
    }

    async function retireInputPrompt(chatId, messageId) {
        if (!messageId || typeof bot.editMessageReplyMarkup !== 'function') return;
        try {
            await bot.editMessageReplyMarkup({ chat_id: chatId, message_id: messageId, inline_keyboard: [] });
        } catch (_) {
            // Older prompts may already have been deleted or had their keyboard removed.
        }
    }

    async function promptFilterStep(chatId, state, messageId, sendAsNextMessage = false) {
        const prompts = {
            1: `<b>ШАГ 2 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Нижняя цена</b>\n\nВведите минимальную цену в BYN. Для договорной цены укажите 0.`,
            2: `<b>ШАГ 3 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Верхняя цена</b>\n\nВведите максимальную цену в BYN. Она должна быть больше или равна минимальной.`,
            3: `<b>ШАГ 4 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Включающие слова</b>\n\nВведите слова через точку с запятой: <code>слово1;слово2;слово3</code>. Для поиска по всей категории отправьте точку (<code>.</code>).`,
            4: `<b>ШАГ 5 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Исключающие слова</b>\n\nВведите слова, которые не должны встречаться в объявлении, через точку с запятой. Если исключения не нужны, отправьте точку (<code>.</code>).`
        };
        const text = `${prompts[state.step]}\n\nОтмена: /c`;
        const previousMessageId = messageId || state.messageId || currentMessageId(chatId);
        if (sendAsNextMessage) {
            // When the user submits a value, show the next step as a fresh message.
            // This preserves the interaction history and makes the transition visible.
            const nextMessageId = await render(chatId, text, [[{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], null);
            state.messageId = nextMessageId;
            await retireInputPrompt(chatId, previousMessageId);
            return nextMessageId;
        }
        const nextMessageId = await render(chatId, text, [[{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], previousMessageId);
        state.messageId = nextMessageId;
        return nextMessageId;
    }

    function beginFieldInput(chatId, user, index, field, messageId) {
        const filter = user.filters[index];
        if (!filter) return showFilters(chatId, user, messageId);
        const definitions = {
            name: ['название фильтра', 'Введите короткое название фильтра.'],
            price: ['ценовой диапазон', 'Введите минимальную и максимальную цену через дефис: <code>100-500</code>. Допускается 0 в качестве нижней границы.'],
            include: ['включающие слова', 'Введите включающие слова через точку с запятой. Точка (.) означает поиск по всей категории.'],
            exclude: ['исключающие слова', 'Введите исключающие слова через точку с запятой. Точка (.) очищает список исключений.']
        };
        const [label, instruction] = definitions[field];
        inputStates.set(String(chatId), { type: 'edit-filter', index, field, messageId });
        render(chatId, `<b>Изменение поля: ${escapeHtml(label)}</b>\n\n${instruction}\n\nОтмена: /c`, [[{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], messageId);
    }

    async function handleMessage(message) {
        const chatId = message.chat && message.chat.id;
        if (!chatId) return false;
        const state = inputStates.get(String(chatId));
        if (!state) return false;
        const text = typeof message.text === 'string' ? message.text.trim() : '';
        const user = getUser(chatId);
        if (!user) {
            inputStates.delete(String(chatId));
            return true;
        }
        if (text === '/c' || text === '/cancel') {
            inputStates.delete(String(chatId));
            user.isFilterActive = false;
            if (user.menuFlow === 'create-filter') user.menuFlow = '';
            await renderCurrent(chatId, currentMessageId(chatId));
            return true;
        }

        if (state.type === 'create-filter') {
            const value = Number(text);
            if (state.step === 1 || state.step === 2) {
                if (!text || !Number.isFinite(value) || !Number.isInteger(value) || value < 0 || (state.step === 2 && value < state.draft.minPrice)) {
                    await render(chatId, `Некорректная цена. Введите целое неотрицательное число, верхняя граница не может быть меньше нижней.\n\n${state.step === 1 ? `<b>ШАГ 2 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Нижняя цена</b>` : `<b>ШАГ 3 ИЗ ${FILTER_WIZARD_TOTAL_STEPS} — Верхняя цена</b>`}`, [[{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], state.messageId);
                    return true;
                }
                if (state.step === 1) state.draft.minPrice = value;
                else state.draft.maxPrice = value;
                state.step++;
                await promptFilterStep(chatId, state, state.messageId, true);
                return true;
            }
            if (!text) {
                await bot.sendMessage(chatId, 'Значение не должно быть пустым. Повторите ввод или отправьте /c для отмены.');
                return true;
            }
            if (state.step === 3) {
                state.draft.tags = text === '.' ? 'Поиск по всем объявлениям в категории' : text.slice(0, runtime('maxFilterWordsLength'));
                state.step++;
                await promptFilterStep(chatId, state, state.messageId, true);
                return true;
            }
            if (state.step === 4) {
                state.draft.excludeTags = text === '.' ? '' : text.slice(0, runtime('maxFilterWordsLength'));
                user.filters.push(state.draft);
                user.isFilterActive = false;
                inputStates.delete(String(chatId));
                await saveUser(user, chatId);
                navigation.set(String(chatId), [{ type: 'main' }, { type: 'filters' }]);
                user.menuFlow = '';
                const savedFilterName = escapeHtml(getFilterName(state.draft, user.filters.length - 1));
                await renderTransientSuccess(
                    chatId,
                    `✅ <b>Фильтр «${savedFilterName}» успешно сохранён.</b>`,
                    state.messageId,
                    statusMessageId => showFilters(chatId, user, statusMessageId)
                );
                return true;
            }
        }

        if (state.type === 'edit-filter') {
            if (!text) {
                await bot.sendMessage(chatId, 'Значение не должно быть пустым. Повторите ввод или отправьте /c для отмены.');
                return true;
            }
            const filter = user.filters[state.index];
            if (!filter) {
                inputStates.delete(String(chatId));
                await showFilters(chatId, user, state.messageId);
                return true;
            }
            if (state.field === 'name') {
                filter.name = text.slice(0, runtime('maxFilterNameLength'));
            } else if (state.field === 'price') {
                const match = text.match(/^\s*(\d+)\s*[-–; ]\s*(\d+)\s*$/);
                if (!match) {
                    await bot.sendMessage(chatId, 'Формат не распознан. Пример: 100-500. Повторите ввод или отправьте /c.');
                    return true;
                }
                const min = Number(match[1]);
                const max = Number(match[2]);
                if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min || max <= 0) {
                    await bot.sendMessage(chatId, 'Диапазон цены некорректен. Верхняя цена должна быть положительной и не меньше нижней.');
                    return true;
                }
                filter.minPrice = min;
                filter.maxPrice = max;
            } else if (state.field === 'include') {
                filter.tags = text === '.' ? 'Поиск по всем объявлениям в категории' : text.slice(0, runtime('maxFilterWordsLength'));
            } else if (state.field === 'exclude') {
                filter.excludeTags = text === '.' ? '' : text.slice(0, runtime('maxFilterWordsLength'));
            }
            inputStates.delete(String(chatId));
            await saveUser(user, chatId);
            const stack = stackFor(chatId);
            stack[stack.length - 1] = { type: 'filter-detail', index: state.index };
            await renderTransientSuccess(
                chatId,
                '✅ <b>Изменения фильтра сохранены.</b>',
                state.messageId,
                statusMessageId => showFilterDetail(chatId, user, state.index, statusMessageId)
            );
            return true;
        }

        if (state.type === 'backup-import') {
            if (!message.document) {
                await bot.sendMessage(chatId, 'Пришлите ZIP-файл резервной копии или отправьте /c для отмены.');
                return true;
            }
            const result = await importBackup(chatId, message);
            await retireInputPrompt(chatId, state.messageId);
            if (!result || !result.ok) {
                inputStates.delete(String(chatId));
                await render(chatId, `Не удалось проверить резервную копию: ${escapeHtml(result && result.error || 'неизвестная ошибка')}`, [[{ text: '⬅️ Назад', callback_data: 'ui:back' }]], null);
                return true;
            }
            const summary = `<b>Резервная копия проверена</b>\n\nТип: <b>${escapeHtml(result.scope)}</b>\nФайлов: <b>${escapeHtml(result.files)}</b>\nСоздана: <b>${escapeHtml(result.createdAt || 'не указано')}</b>\n\nДанные будут применены только после подтверждения. Перед восстановлением текущие данные сохранятся в страховочную копию.`;
            const confirmationMessageId = await render(chatId, summary, [[{ text: '✅ Подтвердить восстановление', callback_data: 'ui:import:confirm' }], [{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], null);
            inputStates.set(String(chatId), { type: 'backup-confirm', messageId: confirmationMessageId });
            return true;
        }

        return false;
    }

    async function handleCallback(query) {
        const action = String(query.data || '');
        if (!action.startsWith('ui:')) return false;
        const chatId = query.message && query.message.chat && query.message.chat.id;
        const messageId = query.message && query.message.message_id;
        if (!chatId) return true;
        updateMessageId(chatId, messageId);
        await bot.answerCallbackQuery(query.id).catch(() => {});
        const user = getUser(chatId);
        if (!user) return true;

        if (action === 'ui:back') return back(chatId, messageId).then(() => true);
        if (action === 'ui:main') {
            navigation.set(String(chatId), [{ type: 'main' }]);
            inputStates.delete(String(chatId));
            return showMain(chatId, user, messageId).then(() => true);
        }
        if (action === 'ui:monitor') {
            if (user.ban || user.adminBlocked) {
                await render(chatId, `🔒 Мониторинг заблокирован до ${new Date(user.lastTimeBan).toLocaleString('ru-RU')}.`, [[{ text: '⬅️ Назад', callback_data: 'ui:back' }]], messageId);
                return true;
            }
            if (!user.filters.length) {
                await render(chatId, 'Сначала создайте хотя бы один фильтр.', [[{ text: 'К моим фильтрам', callback_data: 'ui:filters' }], [{ text: '⬅️ Назад', callback_data: 'ui:back' }]], messageId);
                return true;
            }
            if (user.statusText === user.statusesTxtObj.monitoringOn) {
                user.statusText = user.statusesTxtObj.monitoringOff;
                user.timeOfExecution = '-';
            } else {
                user.statusText = user.statusesTxtObj.monitoringOn;
                user.timeOfExecution = new Date();
            }
            await saveUser(user, chatId);
            await showMain(chatId, user, messageId);
            return true;
        }
        if (action === 'ui:filters') return go(chatId, { type: 'filters' }, messageId).then(() => true);
        if (action === 'ui:filter:add') {
            user.menuFlow = 'create-filter';
            return go(chatId, { type: 'category-picker' }, messageId).then(() => true);
        }
        if (action.startsWith('ui:filter:view:')) {
            const index = Number(action.split(':').pop());
            return go(chatId, { type: 'filter-detail', index }, messageId).then(() => true);
        }
        if (action.startsWith('ui:filter:delete-confirm:')) {
            const index = Number(action.split(':').pop());
            if (!user.filters[index]) return showFilters(chatId, user, messageId).then(() => true);
            user.filters.splice(index, 1);
            if (!user.filters.length && user.statusText === user.statusesTxtObj.monitoringOn) {
                user.statusText = user.statusesTxtObj.monitoringOff;
                user.timeOfExecution = '-';
            }
            await saveUser(user, chatId);
            const stack = stackFor(chatId);
            const filtersIndex = stack.map(item => item.type).lastIndexOf('filters');
            stack.splice(filtersIndex >= 0 ? filtersIndex + 1 : 0);
            await renderTransientSuccess(
                chatId,
                '✅ <b>Фильтр удалён.</b>',
                messageId,
                statusMessageId => showFilters(chatId, user, statusMessageId)
            );
            return true;
        }
        if (action.startsWith('ui:filter:delete:')) {
            const index = Number(action.split(':').pop());
            return go(chatId, { type: 'filter-delete', index }, messageId).then(() => true);
        }
        if (action.startsWith('ui:filter:edit:')) {
            const index = Number(action.split(':').pop());
            return go(chatId, { type: 'filter-edit', index }, messageId).then(() => true);
        }
        if (action.startsWith('ui:filter:field:')) {
            const parts = action.split(':');
            const index = Number(parts[3]);
            const field = parts[4];
            if (field === 'category') {
                user.uiEditFilterIndex = index;
                user.menuFlow = 'edit-category';
                return render(chatId, '<b>Изменение категории и локации</b>\n\nВыберите новую категорию и регион. Существующее значение будет заменено после выбора региона.', [
                    [{ text: 'Начать выбор', callback_data: 'ui:category-edit-start' }],
                    [{ text: 'Отмена', callback_data: 'ui:cancel-category' }]
                ], messageId).then(() => true);
            }
            beginFieldInput(chatId, user, index, field, messageId);
            return true;
        }
        if (action === 'ui:category-edit-start') {
            const categories = require('./telegramBtn.js').categoriesButtons;
            user.categoryWizardReturnMessageId = messageId;
            return render(chatId, `<b>ШАГ 1 ИЗ ${FILTER_CATEGORY_EDIT_TOTAL_STEPS} — Категория</b>\n\nВыберите категорию.`, [
                ...categories,
                [{ text: 'Отмена', callback_data: 'ui:cancel-category' }]
            ], messageId).then(() => true);
        }
        if (action === 'ui:cancel-category') {
            delete user.uiEditFilterIndex;
            delete user.menuFlow;
            const selected = stackFor(chatId).slice().reverse().find(item => item.type === 'filter-detail' || item.type === 'filter-edit');
            const index = selected ? selected.index : 0;
            const stack = stackFor(chatId);
            stack[stack.length - 1] = { type: 'filter-detail', index };
            return showFilterDetail(chatId, user, index, messageId).then(() => true);
        }
        if (action === 'ui:cancel-input') {
            inputStates.delete(String(chatId));
            user.isFilterActive = false;
            if (user.menuFlow === 'create-filter') user.menuFlow = '';
            return renderCurrent(chatId, messageId).then(() => true);
        }
        if (action === 'ui:settings') return go(chatId, { type: 'settings' }, messageId).then(() => true);
        if (action === 'ui:about') return go(chatId, { type: 'about' }, messageId).then(() => true);
        if (action === 'ui:help') return go(chatId, { type: 'help' }, messageId).then(() => true);
        if (action === 'ui:ai') return go(chatId, { type: 'ai' }, messageId).then(() => true);
        if (action === 'ui:audit') return go(chatId, { type: 'audit' }, messageId).then(() => true);
        if (action === 'ui:audit:toggle') {
            const status = await getAuditStatus(chatId);
            if (status.allowed === false) {
                await showAudit(chatId, messageId);
                return true;
            }
            if (!status.everStarted) {
                await showAudit(chatId, messageId);
                return true;
            }
            await setAuditEnabled(chatId, !status.enabled);
            return showAudit(chatId, messageId).then(() => true);
        }
        if (action === 'ui:export:user') {
            await exportBackup(chatId, 'user');
            return true;
        }
        if (action === 'ui:export:all') {
            await exportBackup(chatId, 'user');
            return true;
        }
        if (action.startsWith('ui:export:')) {
            await exportBackup(chatId, action.split(':').pop());
            return true;
        }
        if (action === 'ui:import') {
            inputStates.set(String(chatId), { type: 'backup-import', messageId });
            await render(chatId, '<b>Импорт резервной копии</b>\n\nОтправьте ZIP-файл, экспортированный из KUFAR NOTIFY. До проверки целостности и совместимости существующие данные не изменяются.\n\nДля отмены отправьте /c.', [[{ text: 'Отмена', callback_data: 'ui:cancel-input' }]], messageId);
            return true;
        }
        if (action === 'ui:import:confirm') {
            inputStates.delete(String(chatId));
            if (messageId) {
                await bot.editMessageReplyMarkup({ chat_id: chatId, message_id: messageId, inline_keyboard: [] }).catch(() => {});
            }
            await confirmImportBackup(chatId);
            return true;
        }
        return true;
    }

    function handleLegacySelectionComplete(chatId, user, messageId, categoryData) {
        const index = Number(user.uiEditFilterIndex);
        const filter = user.filters && user.filters[index];
        if (!filter) {
            delete user.uiEditFilterIndex;
            delete user.menuFlow;
            return false;
        }
        filter.category = user.category;
        filter.subCategory = user.subCategory;
        filter.categoryTxt = user.categoryTxt;
        filter.state = categoryData.state;
        filter.town = categoryData.town;
        filter.placeTxt = categoryData.placeTxt;
        delete user.uiEditFilterIndex;
        delete user.menuFlow;
        user.lastEditedFilter = index;
        const stack = stackFor(chatId);
        stack[stack.length - 1] = { type: 'filter-detail', index };
        saveUser(user, chatId).then(() => renderTransientSuccess(
            chatId,
            '✅ <b>Категория и локация фильтра обновлены.</b>',
            messageId,
            statusMessageId => showFilterDetail(chatId, user, index, statusMessageId)
        )).catch(error => console.error('Filter category save failed:', error.message));
        return true;
    }

    function isWaitingForCategoryEdit(user) {
        return Number.isInteger(user && user.uiEditFilterIndex);
    }

    function startMain(chatId, user) {
        return showMain(chatId, user, undefined, true);
    }

    function openFilters(chatId, user) {
        navigation.set(String(chatId), [{ type: 'main' }, { type: 'filters' }]);
        return showFilters(chatId, user);
    }

    function openAddFilter(chatId, user) {
        navigation.set(String(chatId), [{ type: 'main' }, { type: 'filters' }, { type: 'category-picker' }]);
        user.menuFlow = 'create-filter';
        return renderCurrent(chatId);
    }

    function beginBackupImport(chatId) {
        inputStates.set(String(chatId), { type: 'backup-import' });
    }

    return {
        updateMessageId,
        showMain,
        startMain,
        openFilters,
        openAddFilter,
        showFilters,
        showFilterDetail,
        showAiPanel: (chatId, user, messageId) => showAiPanel(chatId, user, messageId),
        beginFilterWizard,
        handleMessage,
        handleCallback,
        back,
        render,
        currentMessageId,
        handleLegacySelectionComplete,
        isWaitingForCategoryEdit,
        beginBackupImport,
        showAudit,
        go,
        getNavigation: navigation
    };
}

module.exports = { createUiController };
