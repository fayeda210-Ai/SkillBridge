/**
 * Central front-end configuration.
 *
 * API_BASE is the ONLY place that knows where the PHP backend lives.
 * Laragon layout (see README):  C:\laragon\www\SkillBridge            -> Backend  => /SkillBridge/api/
 *                               C:\laragon\www\SkillBridge-Frontend   -> Frontend => http://localhost/SkillBridge-Frontend/
 * Use a path (not a full URL) so the session cookie stays same-origin and no CORS setup is needed.
 * No passwords, database settings or secrets belong in this file or anywhere in the browser.
 */
export const API_BASE = '/SkillBridge/api/';

/** Backend web root (used only for the optional demo mailbox link in MAIL_MODE=demo). */
export const BACKEND_ROOT = '/SkillBridge/';

export const ROLES = Object.freeze({ STUDENT: 'Student', COMPANY: 'Company', ADMIN: 'Admin' });

/** Where each role lands after signing in, and where its profile page is. */
export const ROLE_HOME = Object.freeze({
  Student: 'student-dashboard.html',
  Company: 'company-dashboard.html',
  Admin: 'admin-dashboard.html',
});
export const ROLE_PROFILE = Object.freeze({
  Student: 'student-profile.html',
  Company: 'company-profile.html',
  Admin: 'admin-profile.html',
});

/**
 * Which roles may open which page. `null` = public page. The BACKEND enforces the same rules on every API call;
 * this table only decides redirects and which links are shown.
 */
export const PAGE_ACCESS = Object.freeze({
  'index.html': null,
  'jobs.html': null,
  'job-details.html': null,
  'about.html': null,
  'contact.html': null,
  'login.html': null,
  'register.html': null,
  'verify-email.html': null,
  'student-dashboard.html': ['Student'],
  'student-profile.html': ['Student'],
  'applications.html': ['Student'],
  'saved-jobs.html': ['Student'],
  'company-dashboard.html': ['Company'],
  'company-profile.html': ['Company'],
  'my-jobs.html': ['Company'],
  'create-job.html': ['Company'],
  'applicants.html': ['Company'],
  'admin-dashboard.html': ['Admin'],
  'admin-users.html': ['Admin'],
  'admin-companies.html': ['Admin'],
  'admin-jobs.html': ['Admin'],
  'admin-profile.html': ['Admin'],
});

export const LIMITS = Object.freeze({
  cvMaxBytes: 5 * 1024 * 1024,
  cvExtensions: ['pdf', 'doc', 'docx'],
  passwordMin: 8,
  passwordMaxBytes: 72,
  searchDebounceMs: 350,
  pageSize: 10,
});

export const STORAGE_KEYS = Object.freeze({ theme: 'sb_theme', flash: 'sb_flash' });
