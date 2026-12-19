export function buildSoftDeleteMessagePatch(now = new Date()) {
  const deletedAt = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(deletedAt.getTime())) throw new TypeError('Invalid deletion timestamp.');
  return {
    method: 'PATCH',
    headers: { prefer: 'return=representation' },
    body: { deleted_at: deletedAt.toISOString() }
  };
}
