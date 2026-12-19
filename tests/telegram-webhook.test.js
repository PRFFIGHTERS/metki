import test from 'node:test';
import assert from 'node:assert/strict';
import {
  verifyTelegramWebhookSecret,
  getTelegramWebhookTarget,
  createTelegramStartMessage,
  isTelegramStartCommand
} from '../server/telegram-webhook.js';

test('webhook secret comparison is exact and constant-time for equal-length values', () => {
  assert.equal(verifyTelegramWebhookSecret('secret_123', 'secret_123'), true);
  assert.equal(verifyTelegramWebhookSecret('secret_123', 'secret_124'), false);
  assert.equal(verifyTelegramWebhookSecret('short', 'longer'), false);
  assert.equal(verifyTelegramWebhookSecret(undefined, 'secret'), false);
});

test('webhook target is constrained to HTTPS and the app webhook path', () => {
  assert.equal(getTelegramWebhookTarget('https://metki-85yn.onrender.com/'), 'https://metki-85yn.onrender.com/api/telegram/webhook');
  assert.throws(() => getTelegramWebhookTarget('http://example.com'), /HTTPS/);
});

test('start message opens the configured Mini App in a private-chat inline keyboard', () => {
  const payload = createTelegramStartMessage(123456, 'https://metki-85yn.onrender.com');
  assert.equal(payload.chat_id, 123456);
  assert.equal(payload.reply_markup.inline_keyboard[0][0].web_app.url, 'https://metki-85yn.onrender.com/');
});

test('only Telegram /start commands are handled', () => {
  assert.equal(isTelegramStartCommand('/start'), true);
  assert.equal(isTelegramStartCommand('/start@metki_bot payload'), true);
  assert.equal(isTelegramStartCommand('start'), false);
  assert.equal(isTelegramStartCommand('/startled'), false);
});
