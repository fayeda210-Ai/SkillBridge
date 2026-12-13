import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { LIMITS } from '../config.js';
import { debounce } from '../utils/debounce.js';
import { applicationsService } from '../services/applications.service.js';
import { jobsService } from '../services/jobs.service.js';
import { studentService } from '../services/student.service.js';
import { metaService } from '../services/meta.service.js';
import { formatScore, matchClass } from '../utils/format.js';
import { renderPagination } from '../ui/pagination.js';
import { tableLoading, tableMessage, withDisabled } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';

await bootPage({ roles: ['Company'] });
const body = $('#applicantsBody');
const search = $('#searchInput');
const statusFilter = $('#statusFilter');
const qs = new URLSearchParams(location.search);
const state = { job_id: parseInt(qs.get('job_id') || '', 10) || null, q: '', status: '', page: 1 };
let statuses = [];

async function setTitle() {
  if (!state.job_id) return;
  $('#clearJobFilter').hidden = false;
  try {
    const job = await jobsService.get(state.job_id);
    $('#pageTitle').textContent = `Applicants for ${job.title}`;
  } catch { $('#pageTitle').textContent = 'Applicants for this job'; }
}

function statusCell(app) {
  const select = el('select', { class: 'status-select', 'aria-label': `Status for ${app.full_name}` });
  // "Applied" is the starting state: the backend never allows moving back to it
  if (app.status === 'Applied') select.append(el('option', { value: 'Applied', text: 'Applied' }));
  statuses.filter((s) => s !== 'Applied').forEach((s) => select.append(el('option', { value: s, text: s })));
  select.value = app.status;
  select.addEventListener('change', async () => {
    const previous = app.status;
    await withDisabled(select, async () => {
      try {
        await applicationsService.setStatus(app.application_id, select.value);
        app.status = select.value;
        toast(`${app.full_name}: status changed to ${select.value}.`);
      } catch (error) {
        select.value = previous;
        toastError(error.message);
      }
    });
  });
  return select;
}

function cvCell(app) {
  if (!app.has_cv) return el('span', { class: 'gray', text: 'No CV' });
  const button = el('button', { type: 'button', class: 'action-link', text: 'Download', 'aria-label': `Download CV of ${app.full_name}` });
  button.addEventListener('click', () => withDisabled(button, async () => {
    try { await studentService.downloadCv(app.student_id, app.cv_original_name || 'cv'); } catch (error) { toastError(error.message); }
  }));
  return button;
}

function row(app) {
  const skills = (app.match?.matched_skills || []).map((s) => s.name).join(', ') || '—';
  return el('tr', {},
    el('td', {}, el('strong', { text: app.full_name }), app.university ? el('div', { class: 'gray small-note', text: [app.university, app.major].filter(Boolean).join(' · ') }) : null),
    el('td', { text: skills }),
    el('td', {}, el('span', { class: matchClass(app.match?.score), text: formatScore(app.match?.score) })),
    el('td', {}, cvCell(app)),
    el('td', {}, statusCell(app)));
}

let controller = null;
async function load() {
  controller?.abort(); controller = new AbortController();
  tableLoading(body, 5);
  try {
    const { applications, pagination } = await applicationsService.forCompany({ job_id: state.job_id, q: state.q, status: state.status, page: state.page, per_page: LIMITS.pageSize });
    if (!applications.length) {
      const filtered = state.q || state.status;
      body.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: 5 }, filtered ? 'No applicants match your filters.' : 'No applicants yet.')));
      renderPagination($('#pagination'), $('#pageInfo'), { pages: 1, total: 0 }, () => {});
      return;
    }
    body.replaceChildren(...applications.map(row));
    renderPagination($('#pagination'), $('#pageInfo'), pagination, (page) => { state.page = page; load(); });
  } catch (error) {
    if (error.status === 404 && state.job_id) tableMessage(body, 5, 'This job was not found or is not yours.');
    else tableMessage(body, 5, error.message);
  }
}

search.addEventListener('input', debounce(() => { state.q = search.value.trim(); state.page = 1; load(); }, LIMITS.searchDebounceMs));
statusFilter.addEventListener('change', () => { state.status = statusFilter.value; state.page = 1; load(); });

try {
  statuses = (await metaService.get()).application_statuses;
  statuses.forEach((s) => statusFilter.append(el('option', { value: s, text: s })));
} catch { /* error is shown by the table */ }
setTitle();
load();
