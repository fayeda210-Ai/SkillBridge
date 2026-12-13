import { bootPage } from '../core/boot.js';
import { $ } from '../utils/dom.js';
import { jobsService } from '../services/jobs.service.js';
import { renderJobRow } from '../ui/job-card.js';
import { showSkeleton } from '../ui/loading.js';
import { emptyState, errorState } from '../ui/feedback.js';

const session = await bootPage();
const box = $('#featuredJobs');

async function load() {
  showSkeleton(box, 3);
  try {
    const { jobs } = await jobsService.list({ per_page: 3 });
    if (!jobs.length) { box.replaceChildren(emptyState('No jobs published yet', 'New opportunities will appear here as soon as companies publish them.')); return; }
    box.replaceChildren(...jobs.map((job) => renderJobRow(job, { session, badge: 'Active' })));
  } catch (error) {
    box.replaceChildren(errorState(error.message, load));
  }
}
load();
