import { timingSafeEqual } from 'node:crypto';

export function verifyTelegramWebhookSecret(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !provided || !expected) return false;
  const actual = Buffer.from(provided, 'utf8');
  const required = Buffer.from(expected, 'utf8');
  return actual.length === required.length && timingSafeEqual(actual, required);
}

export function getTelegramWebhookTarget(publicBaseUrl) {
  const base = new URL(publicBaseUrl);
  if (base.protocol !== 'https:' || base.username || base.password) {
    throw new TypeError('PUBLIC_BASE_URL must be an HTTPS URL without credentials.');
  }
  return new URL('/api/telegram/webhook', base).toString();
}

export function createTelegramStartMessage(chatId, publicBaseUrl) {
  if (chatId === null || chatId === undefined || !String(chatId).trim()) {
    throw new TypeError('A Telegram private chat ID is required.');
  }
  const base = new URL(publicBaseUrl);
  if (base.protocol !== 'https:' || base.username || base.password) {
    throw new TypeError('PUBLIC_BASE_URL must be an HTTPS URL without credentials.');
  }
  const appUrl = new URL('/', base).toString();
  return {
    chat_id: chatId,
    text: 'Добро пожаловать в «Метки». Откройте приложение кнопкой ниже.',
    reply_markup: {
      inline_keyboard: [[{ text: 'Открыть «Метки»', web_app: { url: appUrl } }]]
    }
  };
}

export function isTelegramStartCommand(text) {
  return typeof text === 'string' && /^\/start(?:@[A-Za-z0-9_]+)?(?:\s|$)/.test(text.trim());
}
