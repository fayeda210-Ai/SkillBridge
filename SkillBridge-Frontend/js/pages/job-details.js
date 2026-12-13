import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { formatDate, joinMeta, parseDate, timeAgo, formatScore, badgeClass } from '../utils/format.js';
import { jobsService } from '../services/jobs.service.js';
import { applicationsService } from '../services/applications.service.js';
import { savedJobsService } from '../services/saved-jobs.service.js';
import { goToLogin } from '../ui/job-card.js';
import { icons } from '../ui/icons.js';
import { emptyState, errorState, toast, toastError } from '../ui/feedback.js';
import { showLoading, withLoading } from '../ui/loading.js';

const session = await bootPage();
const user = session.user;
const isStudent = user?.role === 'Student';
const jobId = parseInt(new URLSearchParams(location.search).get('id') || '', 10);
const stateBox = $('#jobState');
const card = $('#jobCard');

if (!Number.isInteger(jobId) || jobId < 1) {
  stateBox.replaceChildren(emptyState('Job not found', 'This link does not point to a job.', el('a', { href: 'jobs.html', class: 'btn', text: 'Browse jobs' })));
} else {
  load();
}

async function load() {
  showLoading(stateBox, 'Loading job…');
  try {
    const job = await jobsService.get(jobId);
    const [match, applied, saved] = await Promise.all([
      isStudent ? jobsService.match(jobId).catch(() => null) : null,
      isStudent ? applicationsService.mine().then((apps) => apps.some((a) => a.job_id === jobId)).catch(() => false) : false,
      isStudent ? savedJobsService.ids().then((ids) => ids.includes(jobId)).catch(() => false) : false,
    ]);
    stateBox.replaceChildren();
    render(job, match, applied, saved);
  } catch (error) {
    if (error.status === 404) {
      stateBox.replaceChildren(emptyState('Job not available', 'This job does not exist or is no longer open.', el('a', { href: 'jobs.html', class: 'btn', text: 'Browse jobs' })));
    } else {
      stateBox.replaceChildren(errorState(error.message, load));
    }
  }
}

function render(job, match, alreadyApplied, alreadySaved) {
  document.title = `${job.title} - SkillBridge`;
  $('#jobTitle').textContent = job.title;
  $('#companyName').textContent = job.company_name;
  $('#jobInfo').textContent = joinMeta(job.location, job.job_type, `Posted ${timeAgo(job.created_at)}`);
  $('#jobDescription').textContent = job.description;

  // status line only matters when the viewer is the owner / an admin looking at a non-public job
  const statusLine = $('#jobStatusLine');
  if (job.status && job.status !== 'Published') {
    statusLine.replaceChildren(el('span', { class: badgeClass(job.status), text: job.status }));
    statusLine.hidden = false;
  }

  // requirements = the weighted skills (and, for students, which ones they already have)
  const list = $('#requirementsList');
  const skills = job.skills || [];
  if (!skills.length) {
    list.replaceChildren(el('li', { class: 'gray', text: 'No specific skills were listed for this job.' }));
  } else if (match) {
    const have = new Set((match.matched_skills || []).map((s) => s.id));
    list.replaceChildren(...skills.map((s) => el('li', {},
      el('span', { class: have.has(s.id) ? 'check' : 'miss', 'aria-hidden': 'true', text: have.has(s.id) ? '✔' : '✖' }),
      `${s.name} `, el('span', { class: 'weight', text: `(${s.weight}% of match)` }),
      el('span', { class: 'sr-only', text: have.has(s.id) ? ' — you have this skill' : ' — you do not have this skill yet' }))));
  } else {
    list.replaceChildren(...skills.map((s) => el('li', {}, el('span', { class: 'check', 'aria-hidden': 'true', text: '•' }), `${s.name} `, el('span', { class: 'weight', text: `(${s.weight}% of match)` }))));
  }
  $('#skillsList').replaceChildren(...skills.map((s) => el('span', { class: 'tag', text: s.name })));

  const deadline = job.deadline ? parseDate(job.deadline) : null;
  const expired = deadline ? deadline.getTime() + 86400000 <= Date.now() : false;
  $('#deadline').textContent = deadline ? `Deadline: ${formatDate(job.deadline)}${expired ? ' (expired)' : ''}` : 'No application deadline';

  if (match) {
    $('#matchCircle').textContent = formatScore(match.score);
    $('#matchBox').hidden = false;
  }

  setupButtons(job, { expired, alreadyApplied, alreadySaved });
  card.hidden = false;
}

function setupButtons(job, { expired, alreadyApplied, alreadySaved }) {
  const apply = $('#applyBtn');
  const save = $('#saveBtn');
  const wrap = $('#detailsButtons');

  if (user && !isStudent) { wrap.hidden = true; return; }   // companies and admins cannot apply or save

  const open = job.status === 'Published' && !expired;
  let applied = alreadyApplied;
  let saved = alreadySaved;

  const paintApply = () => {
    apply.textContent = applied ? 'Applied ✓' : open ? 'Apply Now' : 'Applications closed';
    apply.disabled = applied || !open;
  };
  const paintSave = () => {
    save.replaceChildren(saved ? icons.bookmarkFilled() : icons.bookmark(), saved ? ' Saved' : ' Save Job');
    save.setAttribute('aria-pressed', String(saved));
  };
  paintApply(); paintSave();

  apply.addEventListener('click', async () => {
    if (!user) return goToLogin('Sign in as a student to apply for this job.');
    await withLoading(apply, 'Applying…', async () => {
      try {
        await applicationsService.apply(job.id);
        applied = true;
        toast('Application submitted. Good luck!');
      } catch (error) {
        if (error.status === 409) { applied = true; toast('You have already applied to this job.', 'info'); }
        else toastError(error.message);
      }
    });
    paintApply();
  });

  save.addEventListener('click', async () => {
    if (!user) return goToLogin('Sign in as a student to save jobs.');
    save.disabled = true;
    try {
      if (saved) { await savedJobsService.remove(job.id); saved = false; toast('Removed from saved jobs.', 'info'); }
      else { await savedJobsService.save(job.id); saved = true; toast('Job saved.'); }
    } catch (error) {
      if (error.status === 409) saved = true; else toastError(error.message);
    } finally { save.disabled = false; paintSave(); }
  });
}
