import { api } from '../core/api.js';

export const jobsService = {
  list: (params = {}) => api.get('jobs/index.php', { query: params }),
  get: (id) => api.get('jobs/show.php', { query: { id } }).then((d) => d.job),
  match: (id) => api.get('jobs/match.php', { query: { id } }).then((d) => d.match),
  mine: (params = {}) => api.get('jobs/mine.php', { query: params }),
  create: (payload) => api.post('jobs/create.php', payload),
  update: (payload) => api.patch('jobs/update.php', payload),
  setStatus: (job_id, status) => api.patch('jobs/status.php', { job_id, status }),
  remove: (job_id) => api.delete('jobs/delete.php', { job_id }),
};
