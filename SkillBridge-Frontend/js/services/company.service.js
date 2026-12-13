import { api } from '../core/api.js';

export const companyService = {
  getProfile: () => api.get('company/profile.php').then((d) => d.profile),
  updateProfile: (payload) => api.put('company/profile.php', payload),
  dashboard: () => api.get('company/dashboard.php'),
};
