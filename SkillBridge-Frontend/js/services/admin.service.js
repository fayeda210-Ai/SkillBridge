import { api, downloadFile } from '../core/api.js';

export const adminService = {
  dashboard: () => api.get('admin/dashboard.php').then((d) => d.statistics),
  users: (params = {}) => api.get('admin/users/index.php', { query: params }),
  setUserStatus: (user_id, status) => api.patch('admin/users/status.php', { user_id, status }),
  companies: (approval_status = 'Pending') => api.get('admin/companies/index.php', { query: { approval_status } }).then((d) => d.companies),
  setCompanyStatus: (company_id, approval_status) => api.patch('admin/companies/status.php', { company_id, approval_status }),
  jobs: (params = {}) => api.get('admin/jobs/index.php', { query: params }),
  messages: (params = {}) => api.get('admin/contact/index.php', { query: params }),
  markMessage: (message_id, is_read) => api.patch('admin/contact/status.php', { message_id, is_read }),
  exportXml: (type) => downloadFile('admin/export.php', { type }, `skillbridge-${type}.xml`),
};
