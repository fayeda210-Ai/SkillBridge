# Changes made to the backend (compared with `SkillBridge_backend_completed.zip`)

No endpoint was removed or renamed, and no front-end file was touched (the zip contained none).

## Bugs fixed
1. `api/admin/skills/index.php` and `api/admin/companies/index.php` used a wrong `require` path and returned HTTP 500 on every call (admin skill management and company approval list were unusable).
2. CV upload failed for files over 2 MB because of PHP's default limit although the project promises 5 MB -> `.htaccess` / `.user.ini` now request 6 MB.
3. The e-mail flow could not work without a mail server: a new account must be verified before login, but `mail()` returned false, so registration was a dead end during a demo -> added a **demo mailbox** (see below). Verification is still enforced.
4. Links inside e-mails ignored the project sub-folder (`/SkillBridge`) -> the base URL now includes it, and the page names are configurable.

## Added (all additive)
- `config/app.php` + `config/local.php` (+ `local.example.php`): one place for DB, mail mode, CORS, session cookie settings. Works on Windows without environment variables. Real environment variables still win.
- `MAIL_MODE=demo`: e-mails go to `storage/mail/outbox.jsonl`, shown by `demo-mailbox.html` / `GET api/dev/outbox.php` (local computer only; `404` in any other mode).
- `admin/dashboard.php`: two extra keys (`pending_companies`, `disabled_users`); existing keys unchanged.
- `register.php` response: extra key `mail_mode`.
- `database.sql` (schema + seed + presentation data), `database/demo_extra.sql`, `database/reset_demo.sql`, notes on legacy migrations.
- `README.md` rewritten for Laragon + HeidiSQL, `API_Documentation.md`, `Demo_Accounts.md`, `Test_Report.md`.
- Removed two leftover 142-byte test PDFs from `storage/cvs/` (not referenced by any database row).

## Left as it was (on purpose)
- All authentication, CSRF, throttling, role checks, matching and job/application logic: they passed every test.
- The old test pages in `tests/`.


## 2026-12-08 - Front-end integration (additive changes only)
- NEW `includes/constants.php` (single source of truth for roles / job types / statuses) + `GET api/meta.php`.
- NEW Saved Jobs API (`api/saved-jobs/*`) and table `saved_jobs`.
- NEW Contact API (`api/contact/create.php`, `api/admin/contact/*`) and table `contact_messages` (honeypot + rate limit).
- NEW `api/company/dashboard.php`.
- CHANGED `auth/login.php`: after a correct password a disabled or unverified account now gets `403` with `errors.reason` instead of the generic `401` (no account enumeration: wrong passwords and unknown e-mails still receive the identical `401`).
- CHANGED `auth/login.php` and `auth/me.php`: response includes `data.profile`.
- CHANGED `jobs/create.php`, `jobs/update.php`: `job_type` restricted to the canonical list.
- CHANGED `admin/users/index.php`: search `q`, `email_verified_at`.
- CHANGED `config/local.php`: e-mail links point to the front-end `verify-email.html` (`APP_URL`, `VERIFY_EMAIL_PATH`).
- Forgot / reset password endpoints were NOT touched and are not used by the new front-end.
