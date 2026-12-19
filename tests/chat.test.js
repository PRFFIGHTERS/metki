import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSoftDeleteMessagePatch } from '../server/chat.js';

test('user chat deletion updates deleted_at instead of physically deleting the row', () => {
  const patch = buildSoftDeleteMessagePatch(new Date('2026-12-19T12:00:00.000Z'));
  assert.equal(patch.method, 'PATCH');
  assert.deepEqual(patch.headers, { prefer: 'return=representation' });
  assert.deepEqual(patch.body, { deleted_at: '2026-12-19T12:00:00.000Z' });
});

test('soft-delete helper rejects invalid timestamps', () => {
  assert.throws(() => buildSoftDeleteMessagePatch('not-a-date'), /Invalid deletion timestamp/);
});
