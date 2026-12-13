import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { LIMITS } from '../config.js';
import { debounce } from '../utils/debounce.js';
import { adminService } from '../services/admin.service.js';
import { formatDate, badgeClass } from '../utils/format.js';
import { renderPagination } from '../ui/pagination.js';
import { tableLoading, tableMessage, withLoading, withDisabled } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modal.js';

const session = await bootPage({ roles: ['Admin'] });
const me = session.user.id;
const body = $('#usersBody');
const state = { q: '', role: '', status: '', page: 1 };

function actionCell(user) {
  if (user.id === me) return el('td', { class: 'gray', text: 'You' });
  const disabled = user.status === 'Disabled';
  const button = el('button', { type: 'button', class: disabled ? 'action-link' : 'danger-link', text: disabled ? 'Enable' : 'Disable' });
  button.addEventListener('click', async () => {
    const name = user.full_name || user.company_name || user.email;
    if (!disabled) {
      const ok = await confirmDialog({ title: 'Disable account?', message: `${name} will no longer be able to sign in until you enable the account again.`, confirmLabel: 'Disable', danger: true });
      if (!ok) return;
    }
    await withDisabled(button, async () => {
      try {
        await adminService.setUserStatus(user.id, disabled ? 'Active' : 'Disabled');
        toast(`${name} ${disabled ? 'enabled' : 'disabled'}.`);
        await load();
      } catch (error) { toastError(error.message); }
    });
  });
  return el('td', {}, button);
}

function row(user) {
  const name = user.full_name || user.company_name || (user.role === 'Admin' ? 'Administrator' : '—');
  return el('tr', {},
    el('td', { text: name }),
    el('td', { text: user.email }),
    el('td', { text: user.role }),
    el('td', {}, el('span', { class: badgeClass(user.status), text: user.status }), user.email_verified_at ? null : el('span', { class: 'gray small-note', text: ' · email not verified' })),
    el('td', { text: formatDate(user.created_at) }),
    actionCell(user));
}

async function load() {
  tableLoading(body, 6);
  try {
    const { users, pagination } = await adminService.users({ q: state.q, role: state.role, status: state.status, page: state.page, per_page: LIMITS.pageSize });
    if (!users.length && state.page > 1) { state.page = pagination.pages || 1; return load(); }
    if (!users.length) {
      tableMessage(body, 6, state.q || state.role || state.status ? 'No accounts match your filters.' : 'No accounts found.');
      renderPagination($('#pagination'), $('#pageInfo'), { pages: 1, total: 0 }, () => {});
      return;
    }
    body.replaceChildren(...users.map(row));
    renderPagination($('#pagination'), $('#pageInfo'), pagination, (page) => { state.page = page; load(); });
  } catch (error) {
    tableMessage(body, 6, error.message);
  }
}

$('#searchInput').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, LIMITS.searchDebounceMs));
$('#roleFilter').addEventListener('change', (e) => { state.role = e.target.value; state.page = 1; load(); });
$('#statusFilter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
$('#exportBtn').addEventListener('click', (e) => withLoading(e.currentTarget, 'Exporting…', async () => {
  try { await adminService.exportXml('users'); toast('Users exported.'); } catch (error) { toastError(error.message); }
}));
load();
