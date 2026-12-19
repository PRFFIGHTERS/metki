import test from 'node:test';
import assert from 'node:assert/strict';
import { serializePublicEvent, serializePublicMessage } from '../server/public-data.js';

test('public event payload never exposes Telegram author IDs', () => {
  const result = serializePublicEvent({ id: 'event-1', author_telegram_id: 12345, description: 'Road event' }, 12345);
  assert.equal(result.is_own, true);
  assert.equal(result.description, 'Road event');
  assert.equal(Object.hasOwn(result, 'author_telegram_id'), false);
});

test('public event payload marks another author without disclosing their ID', () => {
  const result = serializePublicEvent({ id: 'event-2', author_telegram_id: 98765 }, 12345);
  assert.equal(result.is_own, false);
  assert.equal(Object.hasOwn(result, 'author_telegram_id'), false);
});

test('public chat payload exposes ownership boolean but not Telegram author ID', () => {
  const result = serializePublicMessage({ id: 'message-1', author_telegram_id: 12345, message: 'Hello' }, 12345);
  assert.equal(result.is_own, true);
  assert.equal(result.message, 'Hello');
  assert.equal(Object.hasOwn(result, 'author_telegram_id'), false);
});

test('anonymous public payloads never identify the author', () => {
  const event = serializePublicEvent({ id: 'event-3', author_telegram_id: 12345 }, null);
  const message = serializePublicMessage({ id: 'message-3', author_telegram_id: 12345 }, undefined);
  assert.equal(event.is_own, false);
  assert.equal(message.is_own, false);
  assert.equal(Object.hasOwn(event, 'author_telegram_id'), false);
  assert.equal(Object.hasOwn(message, 'author_telegram_id'), false);
});
