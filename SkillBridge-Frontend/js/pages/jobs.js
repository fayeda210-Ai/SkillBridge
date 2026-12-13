import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { LIMITS } from '../config.js';
import { debounce } from '../utils/debounce.js';
import { plural } from '../utils/format.js';
import { jobsService } from '../services/jobs.service.js';
import { metaService } from '../services/meta.service.js';
import { savedJobsService } from '../services/saved-jobs.service.js';
import { renderJobRow } from '../ui/job-card.js';
import { renderPagination } from '../ui/pagination.js';
import { showSkeleton } from '../ui/loading.js';
import { emptyState, errorState } from '../ui/feedback.js';

const session = await bootPage();
const list = $('#jobsList');
const info = $('#resultsInfo');
const searchInput = $('#searchInput');
const typeFilter = $('#typeFilter');
const locationFilter = $('#locationFilter');
const pagination = $('#pagination');
const savedIds = new Set();

// the URL keeps the search state, so refresh / back / sharing a link all work
const params = new URLSearchParams(location.search);
const state = { q: params.get('q') || '', job_type: params.get('type') || '', location: params.get('location') || '', page: Math.max(1, parseInt(params.get('page') || '1', 10) || 1) };
let controller = null;

function syncUrl() {
  const next = new URLSearchParams();
  if (state.q) next.set('q', state.q);
  if (state.job_type) next.set('type', state.job_type);
  if (state.location) next.set('location', state.location);
  if (state.page > 1) next.set('page', String(state.page));
  history.replaceState(null, '', next.toString() ? `?${next}` : location.pathname);
}

async function load() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  showSkeleton(list, 3);
  syncUrl();
  try {
    const data = await jobsService.list({ q: state.q, job_type: state.job_type, location: state.location, page: state.page, per_page: LIMITS.pageSize });
    if (signal.aborted) return;
    const { jobs, pagination: p } = data;
    info.textContent = p.total ? `${plural(p.total, 'job')} found` : '';
    if (!jobs.length) {
      const filtered = state.q || state.job_type || state.location;
      list.replaceChildren(emptyState(filtered ? 'No jobs match your search' : 'No jobs available yet',
        filtered ? 'Try different keywords or clear the filters.' : 'Check back soon — new jobs are published regularly.',
        filtered ? el('button', { type: 'button', class: 'btn-outline', text: 'Clear filters', onClick: clearFilters }) : null));
      renderPagination(pagination, null, { pages: 1 }, () => {});
      return;
    }
    list.replaceChildren(...jobs.map((job) => renderJobRow(job, { session, savedIds })));
    renderPagination(pagination, null, p, (page) => { state.page = page; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  } catch (error) {
    if (error.name === 'AbortError') return;
    list.replaceChildren(errorState(error.message, load));
  }
}

function clearFilters() {
  Object.assign(state, { q: '', job_type: '', location: '', page: 1 });
  searchInput.value = ''; typeFilter.value = ''; locationFilter.value = '';
  load();
}

function fillSelect(select, values, current) {
  const known = new Set(values);
  if (current && !known.has(current)) values = [...values, current];
  values.forEach((v) => select.append(el('option', { value: v, text: v })));
  select.value = current || '';
}

// controls
const search = debounce(() => { state.q = searchInput.value.trim(); state.page = 1; load(); }, LIMITS.searchDebounceMs);
searchInput.addEventListener('input', search);
searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { search.cancel(); state.q = searchInput.value.trim(); state.page = 1; load(); } });
$('#searchBtn').addEventListener('click', () => { search.cancel(); state.q = searchInput.value.trim(); state.page = 1; load(); });
typeFilter.addEventListener('change', () => { state.job_type = typeFilter.value; state.page = 1; load(); });
locationFilter.addEventListener('change', () => { state.location = locationFilter.value; state.page = 1; load(); });

searchInput.value = state.q;
try {
  const meta = await metaService.get();
  fillSelect(typeFilter, meta.job_types, state.job_type);
  fillSelect(locationFilter, meta.locations, state.location);
} catch { /* filters stay on "All"; the list below shows its own error if the server is down */ }

if (session.user?.role === 'Student') {
  try { (await savedJobsService.ids()).forEach((id) => savedIds.add(id)); } catch { /* bookmarks just start unfilled */ }
}
load();
