# Test Report - SkillBridge Backend

Run: 2026-12-06 09:23 UTC  |  Target: `http://127.0.0.1:8000`

**Result: 118 / 118 tests passed**


## Test environment and limits (read first)

- Tested on a fresh copy of the final zip: fresh database from `database.sql`, PHP 8.3 built-in server, MariaDB 10.11 (same SQL features as MySQL 8). The server log showed **0 HTTP 500 errors and no PHP warnings** during the run.
- Apache rules (`.htaccess`) were validated separately with a real Apache: configuration syntax OK; `database.sql`, `*.md`, `config/`, `includes/`, `storage/` and `.user.ini` answer 403 over HTTP.
- **Not tested**: Laragon / Windows / HeidiSQL themselves, and the real front-end pages (the zip contains no front-end). Do one quick run on your laptop: import `database.sql`, open `api/health.php`, then follow `Demo_Accounts.md`.
- Each run uses new random e-mail addresses, so it can be repeated on the same database.

## A. Health & public data

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Health check | 200 | 200 | PASS |
| 2 | Public skills list | >=6 skills | 20 | PASS |
| 3 | Public job list (guest) | >=1 job | {'page': 1, 'per_page': 10, 'total': 5, 'pages': 1} | PASS |
| 4 | Job search by keyword | Junior job found | 200 | PASS |
| 5 | Job details (guest) | job with skills | 200 | PASS |
| 6 | Unknown job -> 404 | 404 | 404 | PASS |
| 7 | Guest cannot call /me | 401 | 401 | PASS |

## B. Student journey

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Register student | 201 + mail stored | 201 Account created. Verify your email before signing in. | PASS |
| 2 | Duplicate email -> 409 | 409 | 409 | PASS |
| 3 | Cannot self-register as Admin | 422 | 422 | PASS |
| 4 | Weak password rejected | 422 | 422 | PASS |
| 5 | Login blocked before e-mail verification | 401 | 401 | PASS |
| 6 | Verification mail found in demo mailbox | token in outbox | True | PASS |
| 7 | Wrong verification token rejected | 400 | 400 | PASS |
| 8 | Verify e-mail | 200 | 200 | PASS |
| 9 | Verification token is single-use | 400 | 400 | PASS |
| 10 | Wrong password -> 401 | 401 | 401 | PASS |
| 11 | Student login | 200 | 200 | PASS |
| 12 | Session valid (/me) | 200 | 200 | PASS |
| 13 | Get student profile | 200 | 200 | PASS |
| 14 | Update profile + skills | 200 | 200 Student profile updated | PASS |
| 15 | Profile reflects update | 3 skills | 200 | PASS |
| 16 | Invalid profile/skills rejected | 422 | 422 | PASS |
| 17 | PUT without CSRF -> 403 | 403 | 403 | PASS |
| 18 | Upload PDF CV | 201 | 201 CV uploaded successfully | PASS |
| 19 | Fake PDF (PHP code) rejected | 422 | 422 | PASS |
| 20 | .exe rejected | 422 | 422 | PASS |
| 21 | Replace CV with DOCX | 201 | 201 CV uploaded successfully | PASS |
| 22 | 4 MB CV accepted (limit is 5 MB) | 201 | 201 CV uploaded successfully | PASS |
| 23 | Student downloads own CV | 200 | 200 | PASS |
| 24 | Job list includes match_score for student | match_score present | 200 | PASS |
| 25 | Match score = 90 (HTML 40 + CSS 30 + JS 20) | 90.0 | 90 | PASS |
| 26 | Apply for job | 201 | 201 Application submitted | PASS |
| 27 | Duplicate application -> 409 | 409 | 409 | PASS |
| 28 | Apply to missing job -> 404 | 404 | 404 | PASS |
| 29 | My applications list | includes job 1 | 200 | PASS |
| 30 | Withdraw application | 200 | 200 Application withdrawn successfully | PASS |
| 31 | Re-apply after withdraw | 201 | 201 | PASS |
| 32 | Change password: wrong current -> 422 | 422 | 422 | PASS |
| 33 | Change password | 200 | 200 Password changed successfully | PASS |
| 34 | Session still valid after password change | 200 | 200 | PASS |
| 35 | Logout | 200 | 200 | PASS |
| 36 | /me after logout -> 401 | 401 | 401 | PASS |
| 37 | Old password no longer works | 401 | 401 | PASS |
| 38 | Login with new password | 200 | 200 | PASS |

## C. Company journey

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Register company (Pending approval) | 201 | 201 Account created. Verify your email before signing in. | PASS |
| 2 | javascript: website rejected | 422 | 422 | PASS |
| 3 | Company login | 200 | 200 | PASS |
| 4 | Company profile (Pending) | 200 | 200 | PASS |
| 5 | Update company profile | 200 | 200 Company profile updated | PASS |
| 6 | Job weights != 100 rejected | 422 | 422 | PASS |
| 7 | Create job (Closed) | 201 | 201 Job created as Closed. Publish it after review. | PASS |
| 8 | Cannot publish before admin approval -> 403 | 403 | 403 | PASS |
| 9 | Student cannot create job -> 403 | 403 | 403 | PASS |

## D. Admin journey

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Admin login | 200 | 200 | PASS |
| 2 | Dashboard statistics | 200 | 200 | PASS |
| 3 | List users (filter role) | 200 | 200 | PASS |
| 4 | New company listed as Pending | 1 | 1 | PASS |
| 5 | Admin approves company | 200 | 200 Company approval status updated | PASS |
| 6 | Student blocked from admin API -> 403 | 403 | 403 | PASS |
| 7 | Company blocked from admin API -> 403 | 403 | 403 | PASS |
| 8 | Admin cannot disable self | 422 | 422 | PASS |

## C2. Company journey (after approval)

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Publish job after approval | 200 | 200 Job status updated | PASS |
| 2 | Edit job + skills | 200 | 200 Job updated | PASS |
| 3 | Company sees own jobs | 200 | 200 | PASS |
| 4 | Published job visible to guests | visible | 200 | PASS |
| 5 | Match score for new job = 100 (all 3 skills) | 100.0 | 100 | PASS |
| 6 | Student applies to company job | 201 | 201 | PASS |
| 7 | Company sees applicant with match + CV flag | applicant visible | 200 | PASS |
| 8 | Company downloads applicant CV | 200 | 200 | PASS |
| 9 | Application status -> Under Review | 200 | 200 | PASS |
| 10 | Application status -> Shortlisted | 200 | 200 | PASS |
| 11 | Application status -> Accepted | 200 | 200 | PASS |
| 12 | Invalid status value rejected | 422 | 422 | PASS |
| 13 | Student sees updated status | Accepted | Accepted | PASS |
| 14 | Cannot withdraw an Accepted application | 404 | 404 | PASS |

## E. Access control between users

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Student cannot download another student's CV | 403 | 403 | PASS |
| 2 | Other company cannot edit job -> 403 | 403 | 403 | PASS |
| 3 | Other company cannot delete job -> 403 | 403 | 403 | PASS |
| 4 | Other company cannot change application -> 403 | 403 | 403 | PASS |
| 5 | Other company cannot download CV -> 403 | 403 | 403 | PASS |
| 6 | Second student applies | 201 | 201 | PASS |
| 7 | Student cannot withdraw someone else's application | 404 | 404 | PASS |

## F. Admin management

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Admin lists all jobs | 200 | 200 | PASS |
| 2 | Admin hides job | 200 | 200 | PASS |
| 3 | Hidden job disappears from public list | hidden | 200 | PASS |
| 4 | Company cannot un-hide admin-hidden job -> 403 | 403 | 403 | PASS |
| 5 | Admin un-hides job | 200 | 200 | PASS |
| 6 | Admin adds skill | 201 | 201 Skill created | PASS |
| 7 | Duplicate skill -> 409 | 409 | 409 | PASS |
| 8 | Admin renames skill | 200 | 200 Skill updated | PASS |
| 9 | Skill in use cannot be deleted -> 409 | 409 | 409 | PASS |
| 10 | Admin deletes unused skill | 200 | 200 | PASS |
| 11 | Export users as XML | 200 | 200 | PASS |
| 12 | Export jobs as XML | 200 | 200 | PASS |
| 13 | Export applications as XML | 200 | 200 | PASS |
| 14 | Admin disables a user | 200 | 200 | PASS |
| 15 | Disabled user session is cut immediately | 403 | 403 | PASS |
| 16 | Disabled user cannot log in | 401 | 401 | PASS |
| 17 | Admin re-enables user | 200 | 200 | PASS |

## G. Password reset & deadlines

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Forgot password request | 200 | 200 | PASS |
| 2 | Unknown e-mail gives identical response (no enumeration) | same message | 200 | PASS |
| 3 | Reset mail in demo mailbox | present | True | PASS |
| 4 | Reset password with token | 200 | 200 Password reset successfully. Please sign in again. | PASS |
| 5 | Reset token is single-use | 400 | 400 | PASS |
| 6 | Login with reset password | 200 | 200 | PASS |
| 7 | Cannot publish job with past deadline | 422 | 422 | PASS |
| 8 | Company deletes own job | 200 | 200 | PASS |

## H. Security & robustness

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Login with bad CSRF token -> 403 | 403 | 403 | PASS |
| 2 | SQL-injection style e-mail -> 422 | 422 | 422 | PASS |
| 3 | SQL-injection in search is harmless | 200 | 200 | PASS |
| 4 | Bad pagination values do not crash | 200 | 200 | PASS |
| 5 | Wrong HTTP method -> 405 | 405 | 405 | PASS |
| 6 | Malformed JSON never returns 500 | 4xx | 403 | PASS |
| 7 | Brute-force login is throttled (429) | 429 appears | [401, 401, 401, 401, 401, 429, 429] | PASS |
| 8 | Student deletes own account | 200 | 200 Account and associated personal data deleted | PASS |
| 9 | Deleted account cannot log in | 401 | 401 | PASS |
| 10 | Company deletes account (jobs/applications cascade) | 200 | 200 Account and associated personal data deleted | PASS |
