import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { LIMITS } from '../config.js';
import { jobsService } from '../services/jobs.service.js';
import { metaService } from '../services/meta.service.js';
import { badgeClass } from '../utils/format.js';
import { renderPagination } from '../ui/pagination.js';
import { tableLoading, tableMessage, withDisabled } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modal.js';

const session = await bootPage({ roles: ['Company'] });
const approved = session.profile?.approval_status === 'Approved';
const body = $('#myJobsBody');
const statusFilter = $('#statusFilter');
const state = { status: '', page: 1 };

async function act(buttons, task, okMessage) {
  await withDisabled(buttons, async () => {
    try { await task(); toast(okMessage); await load(); }
    catch (error) { toastError(error.message); }
  });
}

function actions(job) {
  const wrap = el('div', { class: 'table-actions' });
  const edit = el('a', { href: `create-job.html?id=${job.id}`, class: 'action-link', text: 'Edit' });
  const applicants = el('a', { href: `applicants.html?job_id=${job.id}`, class: 'action-link', text: 'View Applicants' });
  wrap.append(edit, applicants);

  if (job.status === 'Published') {
    const close = el('button', { type: 'button', class: 'action-link', text: 'Close' });
    close.addEventListener('click', () => act([close], () => jobsService.setStatus(job.id, 'Closed'), 'Job closed.'));
    wrap.append(close);
  } else if (job.status === 'Closed') {
    const publish = el('button', { type: 'button', class: 'action-link', text: 'Publish', title: approved ? '' : 'Your company must be approved first' });
    if (!approved) publish.disabled = true;
    publish.addEventListener('click', () => act([publish], () => jobsService.setStatus(job.id, 'Published'), 'Job published.'));
    wrap.append(publish);
  } // Hidden jobs were hidden by an administrator: only the admin can lift that.

  const del = el('button', { type: 'button', class: 'danger-link', text: 'Delete' });
  del.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Delete this job?', message: `"${job.title}" and all of its applications will be permanently deleted.`, confirmLabel: 'Delete job', danger: true });
    if (ok) act([del], () => jobsService.remove(job.id), 'Job deleted.');
  });
  wrap.append(del);
  return wrap;
}

function row(job) {
  return el('tr', {},
    el('td', {}, el('a', { href: `job-details.html?id=${job.id}`, text: job.title })),
    el('td', {}, el('span', { class: badgeClass(job.status), text: job.status }), job.is_expired && job.status === 'Published' ? el('span', { class: 'gray', text: ' (deadline passed)' }) : null),
    el('td', { text: String(job.applications_count) }),
    el('td', {}, actions(job)));
}

async function load() {
  tableLoading(body, 4);
  try {
    const { jobs, pagination } = await jobsService.mine({ status: state.status, page: state.page, per_page: LIMITS.pageSize });
    if (!jobs.length && state.page > 1) { state.page = pagination.pages || 1; return load(); }
    if (!jobs.length) {
      body.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: 4 },
        state.status ? 'No jobs with this status.' : "You haven't created any jobs yet. ", state.status ? null : el('a', { href: 'create-job.html', text: 'Create your first job' }))));
      renderPagination($('#pagination'), $('#pageInfo'), { pages: 1, total: 0 }, () => {});
      return;
    }
    body.replaceChildren(...jobs.map(row));
    renderPagination($('#pagination'), $('#pageInfo'), pagination, (page) => { state.page = page; load(); });
  } catch (error) {
    tableMessage(body, 4, error.message);
  }
}

statusFilter.addEventListener('change', () => { state.status = statusFilter.value; state.page = 1; load(); });
try {
  (await metaService.get()).job_statuses.forEach((s) => statusFilter.append(el('option', { value: s, text: s })));
} catch { /* the list below reports the connection problem */ }
load();
