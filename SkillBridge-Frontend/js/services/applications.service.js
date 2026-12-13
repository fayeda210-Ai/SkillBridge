import { api } from '../core/api.js';

export const applicationsService = {
  apply: (job_id) => api.post('applications/create.php', { job_id }),
  mine: () => api.get('applications/mine.php').then((d) => d.applications),
  withdraw: (application_id) => api.delete('applications/withdraw.php', { application_id }),
  forCompany: (params = {}) => api.get('applications/company.php', { query: params }),
  setStatus: (application_id, status) => api.patch('applications/status.php', { application_id, status }),
};
