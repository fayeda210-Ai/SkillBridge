import { api } from '../core/api.js';
import { setSession, clearSession } from '../core/session.js';

export const authService = {
  register: (payload) => api.post('auth/register.php', payload, { noAuthRedirect: true }),

  /** Resolves with { user, profile }; also primes the session cache and CSRF token. */
  async login(email, password) {
    const data = await api.post('auth/login.php', { email, password }, { noAuthRedirect: true });
    setSession(data.user, data.profile, data.csrf_token);
    return data;
  },

  async logout() {
    try {
      await api.post('auth/logout.php', {}, { noAuthRedirect: true });
    } finally {
      clearSession();
    }
  },

  verifyEmail: (token) => api.post('auth/verify-email.php', { token }, { noAuthRedirect: true }),
  resendVerification: (email) => api.post('auth/resend-verification.php', { email }, { noAuthRedirect: true }),
  changePassword: (current_password, new_password) => api.post('auth/change-password.php', { current_password, new_password }),
};
