import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { adminService } from '../services/admin.service.js';
import { formatDateTime } from '../utils/format.js';
import { emptyState, errorState, toastError } from '../ui/feedback.js';
import { withLoading, showSkeleton } from '../ui/loading.js';

await bootPage({ roles: ['Admin'] });

function bars(stats) {
  const rows = [['Students', stats.students], ['Companies', stats.companies], ['Jobs', stats.jobs], ['Published jobs', stats.published_jobs], ['Applications', stats.applications]];
  const max = Math.max(1, ...rows.map(([, n]) => n));
  $('#overviewBars').replaceChildren(...rows.map(([label, value]) => el('div', { class: 'overview-row' },
    el('span', { text: label }),
    el('div', { class: 'progress-bar', role: 'img', 'aria-label': `${label}: ${value}` }, el('div', { class: 'progress-fill', style: { width: `${(value / max) * 100}%` } })),
    el('span', { class: 'overview-value', text: String(value) }))));
}

async function loadStats() {
  try {
    const s = await adminService.dashboard();
    $('#studentsCount').textContent = String(s.students);
    $('#companiesCount').textContent = String(s.companies);
    $('#jobsCount').textContent = String(s.jobs);
    $('#applicationsCount').textContent = String(s.applications);
    $('#pendingCount').textContent = String(s.pending_companies);
    $('#disabledCount').textContent = String(s.disabled_users);
    bars(s);
  } catch (error) {
    $('#dashState').replaceChildren(errorState(error.message, loadStats));
  }
}

function messageItem(m) {
  const mark = el('button', { type: 'button', class: 'btn-outline btn-sm', text: m.is_read ? 'Mark as unread' : 'Mark as read' });
  mark.addEventListener('click', () => withLoading(mark, 'Saving…', async () => {
    try { await adminService.markMessage(m.id, !m.is_read); await loadMessages(); }
    catch (error) { toastError(error.message); }
  }));
  return el('div', { class: `message-item${m.is_read ? '' : ' unread'}` },
    el('div', { class: 'message-head' }, el('h4', { text: m.subject }), el('span', { class: 'gray small-note', text: formatDateTime(m.created_at) })),
    el('p', { class: 'gray small-note' }, `${m.name} · `, el('a', { href: `mailto:${m.email}`, text: m.email })),
    el('p', { class: 'message-body', text: m.message }),
    mark);
}

async function loadMessages() {
  const box = $('#messagesList');
  if (!box.children.length) showSkeleton(box, 2);
  try {
    const { messages, unread_count: unread, pagination } = await adminService.messages({ per_page: 5 });
    $('#unreadLabel').textContent = unread ? `(${unread} unread)` : '';
    if (!messages.length) { box.replaceChildren(emptyState('No messages yet', 'Messages sent through the Contact page appear here.')); return; }
    box.replaceChildren(...messages.map(messageItem));
    if (pagination.total > messages.length) box.append(el('p', { class: 'gray small-note', text: `Showing the latest ${messages.length} of ${pagination.total} messages.` }));
  } catch (error) {
    box.replaceChildren(errorState(error.message, loadMessages));
  }
}
loadStats();
loadMessages();
