import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { LIMITS } from '../config.js';
import { debounce } from '../utils/debounce.js';
import { adminService } from '../services/admin.service.js';
import { jobsService } from '../services/jobs.service.js';
import { metaService } from '../services/meta.service.js';
import { badgeClass } from '../utils/format.js';
import { renderPagination } from '../ui/pagination.js';
import { tableLoading, tableMessage, withLoading, withDisabled } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modal.js';

await bootPage({ roles: ['Admin'] });
const body = $('#adminJobsBody');
const state = { q: '', status: '', page: 1 };

async function run(button, task, message) {
  await withDisabled(button, async () => {
    try { await task(); toast(message); await load(); } catch (error) { toastError(error.message); }
  });
}

function actions(job) {
  const wrap = el('div', { class: 'table-actions' });
  if (job.status === 'Hidden') {
    const show = el('button', { type: 'button', class: 'action-link', text: 'Show' });
    show.addEventListener('click', () => run(show, () => jobsService.setStatus(job.id, 'Closed'), `"${job.title}" is visible to its company again (status: Closed).`));
    wrap.append(show);
  } else {
    const hide = el('button', { type: 'button', class: 'danger-link', text: 'Hide' });
    hide.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Hide this job?', message: `"${job.title}" will be removed from public search. Only an administrator can show it again.`, confirmLabel: 'Hide job', danger: true });
      if (ok) run(hide, () => jobsService.setStatus(job.id, 'Hidden'), `"${job.title}" hidden.`);
    });
    wrap.append(hide);
  }
  const del = el('button', { type: 'button', class: 'danger-link', text: 'Delete' });
  del.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Delete job permanently?', message: `"${job.title}" and its ${job.applications_count} application(s) will be deleted. This cannot be undone.`, confirmLabel: 'Delete', danger: true });
    if (ok) run(del, () => jobsService.remove(job.id), 'Job deleted.');
  });
  wrap.append(del);
  return wrap;
}

function row(job) {
  return el('tr', {},
    el('td', {}, el('a', { href: `job-details.html?id=${job.id}`, text: job.title })),
    el('td', { text: job.company_name }),
    el('td', {}, el('span', { class: badgeClass(job.status), text: job.status }), job.is_expired && job.status === 'Published' ? el('span', { class: 'gray small-note', text: ' · deadline passed' }) : null),
    el('td', { text: String(job.applications_count) }),
    el('td', {}, actions(job)));
}

async function load() {
  tableLoading(body, 5);
  try {
    const { jobs, pagination } = await adminService.jobs({ q: state.q, status: state.status, page: state.page, per_page: LIMITS.pageSize });
    if (!jobs.length && state.page > 1) { state.page = pagination.pages || 1; return load(); }
    if (!jobs.length) {
      tableMessage(body, 5, state.q || state.status ? 'No jobs match your filters.' : 'No jobs have been posted yet.');
      renderPagination($('#pagination'), $('#pageInfo'), { pages: 1, total: 0 }, () => {});
      return;
    }
    body.replaceChildren(...jobs.map(row));
    renderPagination($('#pagination'), $('#pageInfo'), pagination, (page) => { state.page = page; load(); });
  } catch (error) { tableMessage(body, 5, error.message); }
}

$('#searchInput').addEventListener('input', debounce((e) => { state.q = e.target.value.trim(); state.page = 1; load(); }, LIMITS.searchDebounceMs));
$('#statusFilter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
$('#exportXmlBtn').addEventListener('click', (e) => withLoading(e.currentTarget, 'Exporting…', async () => {
  try { await adminService.exportXml('jobs'); toast('Jobs exported.'); } catch (error) { toastError(error.message); }
}));
try { (await metaService.get()).job_statuses.forEach((s) => $('#statusFilter').append(el('option', { value: s, text: s }))); } catch { /* table shows the error */ }
load();
