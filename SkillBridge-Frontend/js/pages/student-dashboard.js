import { bootPage } from '../core/boot.js';
import { $ } from '../utils/dom.js';
import { jobsService } from '../services/jobs.service.js';
import { applicationsService } from '../services/applications.service.js';
import { savedJobsService } from '../services/saved-jobs.service.js';
import { studentService } from '../services/student.service.js';
import { renderJobRow } from '../ui/job-card.js';
import { showSkeleton } from '../ui/loading.js';
import { emptyState, errorState } from '../ui/feedback.js';
import { profileCompletion } from '../utils/profile.js';
import { el } from '../utils/dom.js';

const session = await bootPage({ roles: ['Student'] });
const name = session.profile?.display_name;
$('#pageTitle').textContent = name ? `Welcome, ${name}!` : 'Welcome!';

const savedIds = new Set();
const box = $('#recommendedJobs');

async function loadStats() {
  const [apps, ids, profile] = await Promise.allSettled([applicationsService.mine(), savedJobsService.ids(), studentService.getProfile()]);
  $('#applicationsCount').textContent = apps.status === 'fulfilled' ? String(apps.value.length) : '–';
  if (ids.status === 'fulfilled') { ids.value.forEach((id) => savedIds.add(id)); $('#savedCount').textContent = String(ids.value.length); }
  else $('#savedCount').textContent = '–';
  $('#completionCount').textContent = profile.status === 'fulfilled' ? `${profileCompletion(profile.value).percent}%` : '–';
}

async function loadJobs() {
  showSkeleton(box, 3);
  try {
    // recommendation = the best skill matches among the newest published jobs (the score comes from the backend)
    const { jobs } = await jobsService.list({ per_page: 50 });
    const top = jobs.filter((j) => typeof j.match_score === 'number' && j.match_score > 0).sort((a, b) => b.match_score - a.match_score).slice(0, 3);
    if (!top.length) {
      box.replaceChildren(emptyState('No jobs to recommend yet', 'Add skills to your profile and check back when new jobs are published.', el('a', { href: 'student-profile.html', class: 'btn', text: 'Update my skills' })));
      return;
    }
    await loadStatsOnce;
    box.replaceChildren(...top.map((job) => renderJobRow(job, { session, savedIds })));
  } catch (error) {
    box.replaceChildren(errorState(error.message, loadJobs));
  }
}

const loadStatsOnce = loadStats();
loadJobs();
