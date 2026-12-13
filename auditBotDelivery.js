'use strict';

const createAuditBotDelivery = ({
    getBot,
    getRuntimeNumber,
    getAdTelegramPhoto,
    sendPhotoWithRetry,
    sendGloballyLimited,
    details,
    logger = console
}) => {
    const escapeHtml = value => String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const formatAdMessage = (ad, chatId) => {
        let aiInfo = '';

        if (ad.aiError || ad.aiMark === '⚠️') {
            const reportUrl = ad.aiReportId && details
                ? details.getReportUrl(chatId, ad.aiReportId)
                : null;
            aiInfo = reportUrl
                ? `⚠️ Ошибка AI. <a href="${escapeHtml(reportUrl)}">Отчёт об ошибке</a>`
                : '⚠️ Ошибка AI. Отчёт временно недоступен.';
        } else if (ad.aiMark) {
            const decisionTitle = ad.aiPhotoAnalyzed ? 'Решение AI (фото)' : 'Решение AI';
            aiInfo = `${decisionTitle}: ${escapeHtml(ad.aiMark)}\nПочему: ${escapeHtml(ad.aiReason || 'Причина не указана')}`;
        } else {
            aiInfo = '⚪ AI не оценивал это объявление (фильтр выключен или нет доступного токена).';
        }

        const hasContractPrice = Number(ad.priceByn) === 0;
        const price = hasContractPrice ? 'Договорная' : `${escapeHtml(ad.priceByn)} BYN`;
        const link = String(ad.link || '');
        const safeAdLink = /^https?:\/\//i.test(link) ? escapeHtml(link) : '';
        const title = escapeHtml(ad.title || 'Без названия');
        const linkedTitle = safeAdLink ? `<a href="${safeAdLink}">${title}</a>` : title;
        const sellerId = String(ad.sellerId || '').trim();
        const sellerUrl = sellerId ? `https://www.kufar.by/user/${encodeURIComponent(sellerId)}` : '';
        const sellerLine = sellerUrl
            ? `<a href="${sellerUrl}">Ссылка на продавца</a>`
            : 'Ссылка на продавца недоступна';
        const phoneStatus = ad.isPhone ? 'номер скрыт' : 'номер есть';

        const descriptionLimit = getRuntimeNumber('maxAdDescriptionLength');
        const notificationLimit = getRuntimeNumber('maxAdNotificationLength');
        const messageParts = [
            linkedTitle,
            `Цена: ${price}`,
            `Описание: ${escapeHtml(String(ad.description || '').slice(0, descriptionLimit))}`,
            `Область: ${escapeHtml(ad.stateTxt || '-')}${ad.townTxt ? ` / ${escapeHtml(ad.townTxt)}` : ''}`,
            `Категория: ${escapeHtml(ad.categoryTxt || '-')}`,
            `${sellerLine}, ${phoneStatus}`,
            `[АУДИТ AI] ${aiInfo}`
        ];

        return messageParts.join('\n\n').slice(0, notificationLimit);
    };

    const sendAuditAd = async (chatId, ad) => {
        const bot = getBot();
        if (!bot) throw new Error('Бот-аудит не запущен: проверьте TOKEN_2 и статус polling.');

        const message = formatAdMessage(ad, chatId);
        const hasContractPrice = Number(ad.priceByn) === 0;
        const messageOptions = {
            parse_mode: 'HTML',
            disable_notification: hasContractPrice && ad.contractPriceSoundEnabled === false,
            disable_web_page_preview: true
        };

        // Подготовка фото выполняется отдельно, но любая её ошибка обязана приводить
        // к отправке текста, а не к потере всего объявления.
        let photo = null;
        try {
            photo = ad.telegramPhotoPromise
                ? await ad.telegramPhotoPromise
                : await getAdTelegramPhoto(ad);
        } catch (error) {
            logger.error('[audit-bot] Не удалось подготовить фото; отправляю текст объявления:', error.message);
        }

        // Один слот глобального лимитера на одно объявление. Если Telegram отклонил
        // фотографию (413/502/другая ошибка), текст отправляется в том же слоте,
        // без дополнительной глобальной паузы и без потери объявления.
        return sendGloballyLimited(async () => {
            if (photo) {
                try {
                    const result = await sendPhotoWithRetry(bot, chatId, photo, {
                        caption: message,
                        ...messageOptions
                    });
                    return { sent: true, mode: 'photo', result };
                } catch (error) {
                    logger.error('[audit-bot] Ошибка отправки фотографии; выполняю текстовый fallback:', error.message);
                }
            }

            const result = await bot.sendMessage(chatId, message, messageOptions);
            return { sent: true, mode: 'text', result };
        });
    };

    return { formatAdMessage, sendAuditAd };
};

module.exports = { createAuditBotDelivery };
