import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { companyService } from '../services/company.service.js';
import { formatDate, formatScore } from '../utils/format.js';
import { tableLoading, tableMessage } from '../ui/loading.js';

await bootPage({ roles: ['Company'] });
const body = $('#recentBody');

async function load() {
  tableLoading(body, 4);
  try {
    const { statistics, recent_applications: recent } = await companyService.dashboard();
    $('#publishedCount').textContent = String(statistics.published_jobs);
    $('#closedCount').textContent = String(statistics.closed_jobs);
    $('#applicantsCount').textContent = String(statistics.applicants);
    if (!recent.length) {
      body.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: 4 }, 'No applications yet. ', el('a', { href: 'create-job.html', text: 'Post a job' }), ' to start receiving candidates.')));
      return;
    }
    body.replaceChildren(...recent.map((a) => el('tr', {},
      el('td', {}, el('a', { href: `applicants.html?job_id=${a.job_id}`, text: a.full_name })),
      el('td', { text: a.job_title }),
      el('td', { class: 'match-text', text: formatScore(a.match?.score) }),
      el('td', { text: formatDate(a.applied_at) }))));
  } catch (error) {
    tableMessage(body, 4, error.message);
  }
}
load();
