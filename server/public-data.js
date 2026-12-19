export function serializePublicEvent(event, viewerTelegramId) {
  if (!event || typeof event !== 'object') return null;
  const { author_telegram_id, ...publicEvent } = event;
  return {
    ...publicEvent,
    is_own: viewerTelegramId !== null && viewerTelegramId !== undefined
      && String(author_telegram_id) === String(viewerTelegramId)
  };
}

export function serializePublicMessage(message, viewerTelegramId) {
  if (!message || typeof message !== 'object') return null;
  const { author_telegram_id, ...publicMessage } = message;
  return {
    ...publicMessage,
    is_own: viewerTelegramId !== null && viewerTelegramId !== undefined
      && String(author_telegram_id) === String(viewerTelegramId)
  };
}
