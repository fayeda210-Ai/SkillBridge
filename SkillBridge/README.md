# SkillBridge - Backend (PHP + MySQL)

PHP Native + PDO + MySQL. No framework. Everything the front-end needs is a JSON API under `/api/`.

## Requirements

- Laragon (Apache + MySQL 8) - or any Apache/PHP setup
- PHP 8.1+ with `pdo_mysql`, `mbstring`, `fileinfo`, `zip` (all enabled in Laragon by default)
- MySQL 8.0.16+ (or MariaDB 10.5+)
- HeidiSQL (comes with Laragon) to import the database

## Run it in 5 steps (Laragon + HeidiSQL)

1. **Copy the folder** `SkillBridge` into `C:\laragon\www\` and press **Start All** in Laragon.
2. **Open HeidiSQL** -> connect to Laragon's MySQL (host `127.0.0.1`, user `root`, empty password, port `3306`).
3. **File -> Run SQL file...** -> choose `database.sql`. It creates the `skillbridge` database, all tables, demo accounts and presentation data. (If you want a clean start later, just run it again after `DROP DATABASE skillbridge;`.)
4. **Check the connection settings** in `config/local.php` (defaults already match Laragon).
5. **Open** `http://localhost/SkillBridge/api/health.php` - you must see `"database": "ok"`.

That's all. Demo logins are in `Demo_Accounts.md`.

## E-mail during the presentation (demo mode)

`config/local.php` ships with `MAIL_MODE = 'demo'`:

- No real e-mail is sent, so the demo never depends on internet or an SMTP server.
- To test student registration without a separate front-end, open `http://localhost/SkillBridge/demo-register.html`, register a student, then open the mailbox below.
- Every "e-mail" (verify account / reset password) is saved in a local demo mailbox. Open **`http://localhost/SkillBridge/demo-mailbox.html`**, press **تفعيل الحساب الآن** to verify the account, or enter a new password for a reset.
- The security check is NOT skipped: a new account still cannot log in until its verification token is used, and tokens are single-use and expire.
- The mailbox only answers requests coming from the same computer.

For real e-mail, set `MAIL_MODE` to `mail` and `MAIL_FROM` to a valid address, and configure PHP `sendmail`/SMTP.

## Demo sign-in test

Open `http://localhost/SkillBridge/demo-login.html` to test the login API with an activated account. This page confirms the login session and displays the account role. It is a backend test page, not a full dashboard.

## Front-end integration notes

- Every request must send the session cookie: `fetch(url, { credentials: 'include' })`.
- Call `GET api/auth/csrf.php` once, then send the returned token in the `X-CSRF-Token` header on every POST/PUT/PATCH/DELETE (login too). Login and `/me` return a fresh token.
- If the front-end is served from a different origin/port than the API (e.g. Live Server on `http://127.0.0.1:5500`), add it to `CORS_ALLOWED_ORIGINS` in `config/local.php`. Same origin needs nothing.
- Links inside e-mails use `/verify-email?token=` and `/reset-password?token=`. If the front-end pages have other names, change `VERIFY_EMAIL_PATH` / `RESET_PASSWORD_PATH` in `config/local.php`. Those pages just read `token` from the URL and call `POST api/auth/verify-email.php` / `reset-password.php`.
- Full endpoint list: `API_Documentation.md`.

## Project map

| Path | Purpose |
|---|---|
| `api/` | All endpoints (auth, student, company, jobs, applications, cv, admin, skills, dev) |
| `includes/` | Bootstrap, auth/session/CSRF, validation, JSON responses, matching |
| `config/database.php`, `config/app.php` | DB connection and settings loader |
| `config/local.php` | **Your settings** (DB, mail mode, CORS). Copy of `local.example.php` |
| `database.sql` | Everything in one file (schema + seed + demo data) |
| `database/schema.sql`, `seed.sql`, `demo_extra.sql` | The same content, split |
| `database/reset_demo.sql` | Clears login lockouts before a presentation |
| `database/migrations/` | Only for old databases (see the README in that folder) |
| `storage/cvs/` | Uploaded CVs (private, served only through `api/cv/download.php`) |
| `storage/mail/` | Demo mailbox file (private) |
| `demo-mailbox.html` | Demo mailbox page |
| `tests/` | Old manual test pages from the earlier stages (optional) |

## Business rules (good to know for the discussion)

- Roles: `Student`, `Company`, `Admin`. Public registration only creates Student or Company.
- A new **Company** is `Pending`: it can log in but **cannot publish jobs** until an Admin approves it.
- A new job is created `Closed`; it can be published only if its skill weights total exactly 100 and the deadline has not passed.
- **Match score** = sum of the weights of the job's required skills that the student has. Calculated live.
- One application per student per job. A student can withdraw only while the status is `Applied` or `Under Review`.
- Admin can disable users (their open session stops immediately), approve/reject companies, hide jobs, manage skills, export XML.
- Security: password hashing, prepared statements, CSRF token, HttpOnly session cookie, login throttling (5 failures / 15 min per account+IP), session timeout (30 min idle), private CV storage with permission-checked download.

## Troubleshooting

| Problem | Fix |
|---|---|
| `health.php` says database unavailable | MySQL not started, or wrong values in `config/local.php`; confirm `database.sql` was imported |
| "Too many login attempts" | Run `database/reset_demo.sql` in HeidiSQL (or wait 15 minutes) |
| CV upload larger than 2 MB fails | Raise `upload_max_filesize` and `post_max_size` in Laragon's `php.ini` (the project's `.htaccess` already asks for 6M) |
| Login works in Postman but not from the page | Missing `credentials: 'include'`, missing `X-CSRF-Token`, or CORS origin not listed |
| Blank 500 error | Look at the Apache/PHP error log (Laragon -> Menu -> Apache -> error.log) - errors are logged, never shown to users |
| Using Nginx instead of Apache | `.htaccess` is ignored: block `storage/`, `config/`, `includes/`, `database/` in the Nginx config |
