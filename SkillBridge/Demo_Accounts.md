# Demo Accounts (available right after importing `database.sql`)

| Role | Email | Password | Notes |
|---|---|---|---|
| Admin | `demo.admin@skillbridge.local` | `Admin@123` | Manages users, companies, jobs, skills |
| Company | `demo.company@skillbridge.local` | `Company@123` | Approved. Has 3 jobs and applicants |
| Company | `technova.company@skillbridge.local` | `Company@123` | Approved. Has 2 jobs |
| Company | `newstartup.company@skillbridge.local` | `Company@123` | **Pending** - approve it live from the Admin account |
| Student | `demo.student@skillbridge.local` | `Student@123` | Skills: HTML, CSS, SQL. Applied to 2 jobs |
| Student | `sara.student@skillbridge.local` | `Student@123` | Front-end skills, 2 applications |
| Student | `omar.student@skillbridge.local` | `Student@123` | Backend / database skills, 2 applications |

All demo accounts are already e-mail-verified. Change/delete them before any real deployment.

## Suggested presentation scenario (about 7 minutes)

1. **Student registers**: create a new student account -> open `demo-mailbox.html` -> press "تفعيل الحساب الآن" -> log in.
2. **Student completes the profile**: name/university/major/bio, pick skills, upload a PDF CV.
3. **Student sees matching jobs**: the job list shows a match score per job (e.g. skills HTML+CSS+JavaScript give 100% on the Front-End job). Apply to one job; show that applying twice is refused.
4. **Company side**: log in as `demo.company@...` -> add a new job with skill weights totalling 100 -> publish it -> open applicants (match score, CV download) -> move one application to Shortlisted / Accepted.
5. **Student sees the new status** on "My applications".
6. **Admin side**: log in as `demo.admin@...` -> dashboard statistics -> approve `newstartup.company` -> try disabling a user -> manage skills -> export XML.
7. (Optional) **Forgot password**: request a reset -> take the token from `demo-mailbox.html` -> set a new password -> log in.

Tip: if you ever see "Too many login attempts", run `database/reset_demo.sql` in HeidiSQL.
