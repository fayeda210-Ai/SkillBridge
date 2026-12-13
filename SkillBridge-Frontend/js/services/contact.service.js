import { api } from '../core/api.js';

export const contactService = {
  send: (payload) => api.post('contact/create.php', payload, { noAuthRedirect: true }),
};
