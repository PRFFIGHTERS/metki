const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const initData = tg?.initData || '';
const pageMeta = {
  overview: ['Обзор', 'Состояние приложения и последние события.'],
  feedback: ['Обращения', 'Ошибки и предложения пользователей.'],
  reports: ['Жалобы', 'Проверка жалоб на опубликованные метки.'],
  events: ['Метки', 'Модерация активных, скрытых и истёкших меток.'],
  users: ['Пользователи', 'Профили, роли и ограничения доступа.'],
  chat: ['Общий чат', 'Модерация сообщений общего чата.'],
  system: ['Настройки приложения', 'Серверные настройки для всех пользователей.'],
  audit: ['Журнал действий', 'История административных операций.']
};
const pageState = Object.fromEntries(Object.keys(pageMeta).map((key) => [key, { offset: 0, loaded: false }]));
let currentPage = 'overview';
let session = null;
let toastTimer = null;

function toast(message, error = false) {
  const node = $('toast');
  node.textContent = message;
  node.classList.toggle('error', error);
  node.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('visible'), 3200);
}
function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
}
function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined && value !== null) element.textContent = String(value);
  return element;
}
function actionButton(label, action, data = {}, variant = 'secondary') {
  const button = node('button', 'button ' + variant, label);
  button.type = 'button';
  button.dataset.action = action;
  for (const [key, value] of Object.entries(data)) button.dataset[key] = String(value);
  return button;
}
function card(title, meta, body) {
  const article = node('article', 'record-card');
  const heading = node('div', 'record-heading');
  heading.append(node('b', '', title), node('small', '', meta));
  article.append(heading);
  if (body) article.append(node('p', 'record-message', body));
  return article;
}
function renderList(container, items, renderItem, emptyText = 'Записей пока нет.', append = false) {
  if (!append) container.replaceChildren();
  if (!Array.isArray(items) || !items.length) {
    if (!append) container.append(node('div', 'empty-state', emptyText));
    return;
  }
  if (!append) container.querySelector('.empty-state')?.remove();
  for (const item of items) container.append(renderItem(item));
}
function appendActions(target, buttons) {
  const row = node('div', 'record-actions');
  for (const button of buttons) row.append(button);
  target.append(row);
}
async function api(path, payload = {}, query = {}) {
  if (!initData) throw new Error('Откройте административную панель из Telegram Mini App.');
  const url = new URL(path, window.location.origin);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const response = await fetch(url.pathname + url.search, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ initData, ...payload }),
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Ошибка запроса (' + response.status + ').');
  return data;
}
function setPage(page, force = false) {
  if (!pageMeta[page]) return;
  currentPage = page;
  document.querySelectorAll('.page').forEach((section) => section.classList.toggle('active', section.id === 'page-' + page));
  document.querySelectorAll('.nav-item[data-page]').forEach((button) => button.classList.toggle('active', button.dataset.page === page));
  $('pageCrumb').textContent = page.toUpperCase();
  $('pageTitle').textContent = pageMeta[page][0];
  $('pageSubtitle').textContent = pageMeta[page][1];
  if (force || !pageState[page].loaded) loadPage(page, true);
}
function queryFor(page) {
  const query = { limit: 40, offset: pageState[page].offset };
  if (page === 'feedback') Object.assign(query, { q: $('feedbackSearch').value.trim(), status: $('feedbackStatus').value, kind: $('feedbackKind').value });
  if (page === 'reports') query.status = $('reportStatus').value;
  if (page === 'events') Object.assign(query, { q: $('eventsSearch').value.trim(), status: $('eventsStatus').value });
  if (page === 'users') query.q = $('usersSearch').value.trim();
  return query;
}
async function loadPage(page, reset = false) {
  const state = pageState[page];
  if (reset) state.offset = 0;
  try {
    if (page === 'overview') {
      const { overview = {} } = await api('/api/admin/overview');
      const stats = [
        ['Пользователи', overview.total_users ?? 0],
        ['Новые сегодня', overview.users_today ?? 0],
        ['Активные метки', overview.active_markers ?? 0],
        ['Открытые жалобы', overview.open_reports ?? 0]
      ];
      $('overviewStats').replaceChildren(...stats.map(([label, value]) => {
        const item = node('div', 'stat-card');
        item.append(node('small', '', label), node('strong', '', value));
        return item;
      }));
      const activity = overview.recent_activity || [];
      renderList($('activityList'), activity, (item) => card(item.title || item.type, formatDate(item.created_at), item.type), 'Активности пока нет.');
      renderList($('adminActivityList'), overview.recent_admin_actions || [], (item) => card(item.action, formatDate(item.created_at), item.entity_type + (item.entity_id ? ' · ' + item.entity_id : '')), 'Административных действий пока нет.');
      $('feedbackBadge').hidden = !(overview.new_feedback > 0);
      $('feedbackBadge').textContent = String(overview.new_feedback || 0);
      $('reportsBadge').hidden = !(overview.open_reports > 0);
      $('reportsBadge').textContent = String(overview.open_reports || 0);
      $('maintenanceBanner').hidden = !session?.settings?.maintenanceMode;
    } else if (page === 'feedback') {
      const { feedback = [] } = await api('/api/admin/feedback/list', {}, queryFor(page));
      renderList($('feedbackList'), feedback, (item) => {
        const who = item.author?.display_name || item.author?.first_name || item.author?.username || item.author_telegram_id;
        const entry = card(who, formatDate(item.created_at) + ' · ' + item.kind, item.message);
        const controls = ['new','reviewing','resolved','rejected'].map((status) => actionButton(({new:'Новая',reviewing:'В работе',resolved:'Решена',rejected:'Отклонить'})[status], 'feedback-status', { id: item.id, status }));
        appendActions(entry, controls);
        return entry;
      }, 'Обращений нет.', state.offset > 0);
      $('feedbackMore').hidden = feedback.length < 40;
    } else if (page === 'reports') {
      const { reports = [] } = await api('/api/admin/reports/list', {}, queryFor(page));
      renderList($('reportsList'), reports, (item) => {
        const entry = card(item.event?.description || 'Метка недоступна', formatDate(item.created_at) + ' · ' + (item.reporter?.username ? '@' + item.reporter.username : item.reporter_telegram_id), item.reason || 'Причина не указана');
        appendActions(entry, [
          actionButton('Скрыть метку', 'report-update', { eventId: item.event_id, reporterId: item.reporter_telegram_id, mode: 'hide' }, 'danger'),
          actionButton('Оставить метку', 'report-update', { eventId: item.event_id, reporterId: item.reporter_telegram_id, mode: 'keep' }),
          actionButton('Отклонить жалобу', 'report-update', { eventId: item.event_id, reporterId: item.reporter_telegram_id, mode: 'dismiss' })
        ]);
        return entry;
      }, 'Жалоб нет.', state.offset > 0);
      $('reportsMore').hidden = reports.length < 40;
    } else if (page === 'events') {
      const { events = [] } = await api('/api/admin/events/list', {}, queryFor(page));
      renderList($('eventsList'), events, (item) => {
        const entry = card(item.description, formatDate(item.created_at) + ' · ' + item.status, 'Автор Telegram ID: ' + item.author_telegram_id + ' · ' + item.latitude + ', ' + item.longitude);
        if (item.status !== 'expired' && new Date(item.expires_at).getTime() > Date.now()) {
          appendActions(entry, [actionButton(item.status === 'active' ? 'Скрыть' : 'Восстановить', 'event-status', { id: item.id, status: item.status === 'active' ? 'hidden' : 'active' }, item.status === 'active' ? 'danger' : 'secondary')]);
        }
        return entry;
      }, 'Метки не найдены.', state.offset > 0);
      $('eventsMore').hidden = events.length < 40;
    } else if (page === 'users') {
      const { users = [] } = await api('/api/admin/users/list', {}, queryFor(page));
      renderList($('usersList'), users, (item) => {
        const name = item.display_name || [item.first_name, item.last_name].filter(Boolean).join(' ') || 'Пользователь';
        const flags = [item.is_owner ? 'Владелец' : item.is_admin ? 'Администратор' : 'Пользователь', item.is_blocked ? 'Заблокирован' : 'Доступен'].join(' · ');
        const entry = card(name, (item.username ? '@' + item.username + ' · ' : '') + item.telegram_id + ' · ' + flags,
          'Метки: ' + item.marker_count + ' · Сообщения: ' + item.message_count + ' · Обращения: ' + item.feedback_count);
        appendActions(entry, [actionButton('Открыть профиль', 'user-detail', { id: item.telegram_id })]);
        return entry;
      }, 'Пользователей не найдено.', state.offset > 0);
      $('usersMore').hidden = users.length < 40;
    } else if (page === 'chat') {
      const { messages = [] } = await api('/api/admin/chat/list', {}, queryFor(page));
      renderList($('chatList'), messages, (item) => {
        const entry = card(item.author_name, formatDate(item.created_at) + ' · ' + (item.deleted_at ? 'Удалено' : 'Активно'), item.message);
        if (!item.deleted_at) appendActions(entry, [actionButton('Удалить у всех', 'chat-delete', { id: item.id }, 'danger')]);
        return entry;
      }, 'Сообщений нет.', state.offset > 0);
      $('chatMore').hidden = messages.length < 40;
    } else if (page === 'system') {
      const { settings = {} } = await api('/api/admin/system/settings');
      session.settings = settings;
      $('systemMaintenance').checked = settings.maintenanceMode === true;
      $('systemPublishing').checked = settings.publishingEnabled !== false;
      $('systemChat').checked = settings.chatEnabled !== false;
      $('systemFeedback').checked = settings.feedbackEnabled !== false;
      $('systemAnnouncement').value = settings.announcement || '';
      $('systemSavedAt').textContent = 'Настройки загружены с сервера';
    } else if (page === 'audit') {
      const { entries = [] } = await api('/api/admin/audit/list', {}, queryFor(page));
      renderList($('auditList'), entries, (item) => card(item.action, formatDate(item.created_at) + ' · ' + (item.actor?.username ? '@' + item.actor.username : item.actor_telegram_id), item.entity_type + (item.entity_id ? ' · ' + item.entity_id : '') + ' · ' + JSON.stringify(item.details || {})), 'Записей журнала нет.', state.offset > 0);
      $('auditMore').hidden = entries.length < 40;
    }
    state.loaded = true;
  } catch (error) {
    toast(error.message, true);
  }
}
function openDialog(title, content) {
  $('dialogTitle').textContent = title;
  $('dialogBody').replaceChildren(content);
  $('detailDialog').showModal();
}
async function showUser(telegramId) {
  try {
    const data = await api('/api/admin/users/detail', { telegramId });
    const profile = data.profile;
    const body = node('div', 'user-detail-content');
    const fields = [
      ['Имя', profile.display_name || [profile.first_name, profile.last_name].filter(Boolean).join(' ')],
      ['Username', profile.username ? '@' + profile.username : '—'],
      ['Telegram ID', profile.telegram_id],
      ['Роль', profile.is_owner ? 'Владелец' : profile.is_admin ? 'Администратор' : 'Пользователь'],
      ['Доступ до', profile.access_expires_at ? formatDate(profile.access_expires_at) : 'Навсегда'],
      ['Создан', formatDate(profile.created_at)],
      ['Ограничение', profile.is_blocked ? 'Заблокирован' : profile.suspended_until ? formatDate(profile.suspended_until) : 'Нет']
    ];
    for (const [label, value] of fields) {
      const line = node('p', 'detail-field');
      line.append(node('b', '', label + ': '), document.createTextNode(' ' + (value || '—')));
      body.append(line);
    }
    body.append(node('h3', '', 'Модерация'));
    const controls = node('div', 'record-actions');
    controls.append(actionButton('Предупреждение', 'user-moderate', { id: telegramId, mode: 'warn' }));
    controls.append(actionButton('Ограничить на время', 'user-moderate', { id: telegramId, mode: 'suspend' }));
    controls.append(actionButton('Заблокировать', 'user-moderate', { id: telegramId, mode: 'ban' }, 'danger'));
    controls.append(actionButton('Восстановить доступ', 'user-moderate', { id: telegramId, mode: 'restore' }));
    body.append(controls);
    if (session?.admin?.isOwner && !profile.is_owner && !profile.is_env_admin) {
      const roles = node('div', 'record-actions');
      roles.append(actionButton(profile.is_admin ? 'Снять администратора' : 'Назначить администратором', 'user-role', { id: telegramId, mode: profile.is_admin ? 'revoke' : 'grant' }, profile.is_admin ? 'danger' : 'secondary'));
      body.append(roles);
    }
    if (!profile.is_admin && !profile.is_owner) {
      const access = node('div', 'record-actions');
      access.append(actionButton('Изменить срок доступа', 'user-access', { id: telegramId }));
      body.append(access);
    }
    body.append(node('h3', '', 'Последние метки и сообщения'));
    for (const item of (data.events || []).slice(0, 5)) body.append(node('p', 'detail-field', 'Метка · ' + item.description + ' · ' + formatDate(item.created_at)));
    for (const item of (data.messages || []).slice(0, 5)) body.append(node('p', 'detail-field', 'Сообщение · ' + item.message + ' · ' + formatDate(item.created_at)));
    openDialog('Профиль пользователя', body);
  } catch (error) { toast(error.message, true); }
}
document.addEventListener('click', async (event) => {
  const nav = event.target.closest('[data-page]');
  if (nav) { setPage(nav.dataset.page); return; }
  const go = event.target.closest('[data-go]');
  if (go) { setPage(go.dataset.go); return; }
  const refresh = event.target.closest('[data-refresh]');
  if (refresh) { loadPage(refresh.dataset.refresh, true); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action } = button.dataset;
  try {
    if (action === 'feedback-status') {
      await api('/api/admin/feedback/update', { id: button.dataset.id, status: button.dataset.status });
      toast('Статус обращения обновлён.');
      loadPage('feedback', true);
    } else if (action === 'report-update') {
      const actionMap = { hide: 'hide', keep: 'keep', dismiss: 'dismiss' };
      await api('/api/admin/reports/update', { eventId: button.dataset.eventId, reporterTelegramId: button.dataset.reporterId, action: actionMap[button.dataset.mode] });
      toast('Жалоба обработана.');
      loadPage('reports', true);
      loadPage('overview', true);
    } else if (action === 'event-status') {
      await api('/api/admin/events/update', { eventId: button.dataset.id, status: button.dataset.status });
      toast('Статус метки обновлён.');
      loadPage('events', true);
    } else if (action === 'user-detail') {
      showUser(button.dataset.id);
    } else if (action === 'chat-delete') {
      if (!confirm('Удалить сообщение у всех пользователей?')) return;
      await api('/api/admin/chat/delete', { messageId: button.dataset.id });
      toast('Сообщение мягко удалено.');
      loadPage('chat', true);
    } else if (action === 'user-role') {
      const grant = button.dataset.mode === 'grant';
      if (!confirm(grant ? 'Назначить пользователя администратором?' : 'Снять административную роль?')) return;
      if (grant && !confirm('Подтвердите повторно: вы действительно хотите выдать права администратора?')) return;
      await api('/api/admin/users/role', {
        telegramId: button.dataset.id, action: grant ? 'grant' : 'revoke',
        ...(grant ? { confirmation: 'MAKE_ADMIN', confirmationAgain: 'MAKE_ADMIN' } : {})
      });
      toast('Роль обновлена.');
      $('detailDialog').close();
      loadPage('users', true);
    } else if (action === 'user-access') {
      const raw = prompt('Введите дату окончания доступа в ISO-формате или оставьте поле пустым для бессрочного доступа.');
      if (raw === null) return;
      await api('/api/admin/users/access', { telegramId: button.dataset.id, accessExpiresAt: raw.trim() || null });
      toast('Срок доступа обновлён.');
      $('detailDialog').close();
      loadPage('users', true);
    } else if (action === 'user-moderate') {
      const mode = button.dataset.mode;
      const reason = mode === 'restore' ? '' : prompt('Причина действия (минимум 3 символа):');
      if (reason === null) return;
      const hours = mode === 'suspend' ? Number(prompt('Срок ограничения в часах (1–720):', '24')) : 24;
      await api('/api/admin/users/moderate', { telegramId: button.dataset.id, action: mode, reason: reason || '', hours });
      toast('Модерация пользователя сохранена.');
      $('detailDialog').close();
      loadPage('users', true);
    }
  } catch (error) { toast(error.message, true); }
});
for (const [id, page] of [
  ['feedbackSearch', 'feedback'], ['feedbackStatus', 'feedback'], ['feedbackKind', 'feedback'],
  ['reportStatus', 'reports'], ['eventsSearch', 'events'], ['eventsStatus', 'events'], ['usersSearch', 'users']
]) {
  $(id).addEventListener('change', () => loadPage(page, true));
}
$('refreshPage').addEventListener('click', () => loadPage(currentPage, true));
$('closeAdmin').addEventListener('click', () => { window.location.assign('/'); });
$('dialogClose').addEventListener('click', () => $('detailDialog').close());
for (const id of ['feedbackMore','reportsMore','eventsMore','usersMore','chatMore','auditMore']) {
  $(id).addEventListener('click', () => {
    pageState[currentPage].offset += 40;
    loadPage(currentPage, false);
  });
}
$('saveSystem').addEventListener('click', async () => {
  try {
    const settings = {
      maintenanceMode: $('systemMaintenance').checked,
      publishingEnabled: $('systemPublishing').checked,
      chatEnabled: $('systemChat').checked,
      feedbackEnabled: $('systemFeedback').checked,
      announcement: $('systemAnnouncement').value.trim()
    };
    const result = await api('/api/admin/system/update', { settings });
    session.settings = result.settings;
    $('systemSavedAt').textContent = 'Сохранено ' + new Date().toLocaleTimeString('ru-RU');
    toast('Настройки приложения сохранены.');
  } catch (error) { toast(error.message, true); }
});
$('authBack').addEventListener('click', () => window.location.assign('/'));

async function boot() {
  if (!initData) throw new Error('Нет подписанных данных Telegram. Откройте панель через профиль приложения.');
  const result = await api('/api/admin/session');
  session = result;
  $('adminName').textContent = result.admin?.name || 'Администратор';
  $('adminUsername').textContent = result.admin?.username ? '@' + result.admin.username : 'Telegram ID ' + result.admin?.id;
  $('adminAvatar').textContent = (result.admin?.name || 'A').slice(0, 1).toUpperCase();
  $('authShell').hidden = true;
  $('adminShell').hidden = false;
  setPage('overview', true);
}
boot().catch((error) => {
  $('authTitle').textContent = 'Доступ не предоставлен';
  $('authDescription').textContent = error.message || 'Проверьте вход через Telegram.';
  $('authLoader').hidden = true;
  $('authBack').hidden = false;
  toast(error.message, true);
});
