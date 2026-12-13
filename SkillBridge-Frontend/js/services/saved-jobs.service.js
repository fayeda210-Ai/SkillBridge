import { api } from '../core/api.js';

export const savedJobsService = {
  list: () => api.get('saved-jobs/index.php').then((d) => d.jobs),
  ids: () => api.get('saved-jobs/index.php', { query: { ids_only: 1 } }).then((d) => d.job_ids),
  save: (job_id) => api.post('saved-jobs/create.php', { job_id }),
  remove: (job_id) => api.delete('saved-jobs/delete.php', { job_id }),
};
