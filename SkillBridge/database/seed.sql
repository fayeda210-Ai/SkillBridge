-- DEVELOPMENT ONLY. Do not use these demo accounts in production.
-- Demo passwords:
--   demo.student@skillbridge.local  / Student@123
--   demo.company@skillbridge.local  / Company@123
--   demo.admin@skillbridge.local    / Admin@123
-- Hashes below were generated with PHP password_hash(..., PASSWORD_DEFAULT).

USE skillbridge;

INSERT IGNORE INTO users (email, password_hash, role, status, email_verified_at) VALUES
('demo.student@skillbridge.local', '$2y$12$AmpFEimsq0mxnFLUhOMphuFEnegd2Egs/Un0Dto6ww1.KRGWtpQ3C', 'Student', 'Active', UTC_TIMESTAMP()),
('demo.company@skillbridge.local', '$2y$12$zRSiHsXk.gK5OK1cwcYGf.QC7XbauUyvuhEEgSOP8YsXUj1HUOEga', 'Company', 'Active', UTC_TIMESTAMP()),
('demo.admin@skillbridge.local', '$2y$12$TcyReN.6DQ80P/teqz1.6OvgSGwErUNtmOwTiwNGAcUNUaGEoHn9C', 'Admin', 'Active', UTC_TIMESTAMP());

SET @student_id = (SELECT id FROM users WHERE email = 'demo.student@skillbridge.local' LIMIT 1);
SET @company_id = (SELECT id FROM users WHERE email = 'demo.company@skillbridge.local' LIMIT 1);

INSERT INTO student_profiles (user_id, full_name, university, major, bio)
VALUES (@student_id, 'Demo Student', 'Damanhur University', 'Computer Science', 'Demo student profile for local testing.')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  university = VALUES(university),
  major = VALUES(major),
  bio = VALUES(bio);

INSERT INTO company_profiles (user_id, company_name, description, website, approval_status)
VALUES (@company_id, 'SkillBridge Demo Company', 'A sample company profile for local testing.', 'https://example.com', 'Approved')
ON DUPLICATE KEY UPDATE
  company_name = VALUES(company_name),
  description = VALUES(description),
  website = VALUES(website),
  approval_status = 'Approved';

INSERT IGNORE INTO skills (name) VALUES
('HTML'), ('CSS'), ('JavaScript'), ('SQL'), ('PHP'), ('Bootstrap');

SET @html_id = (SELECT id FROM skills WHERE name = 'HTML' LIMIT 1);
SET @css_id = (SELECT id FROM skills WHERE name = 'CSS' LIMIT 1);
SET @javascript_id = (SELECT id FROM skills WHERE name = 'JavaScript' LIMIT 1);
SET @sql_id = (SELECT id FROM skills WHERE name = 'SQL' LIMIT 1);

INSERT IGNORE INTO student_skills (student_id, skill_id) VALUES
(@student_id, @html_id),
(@student_id, @css_id),
(@student_id, @sql_id);

-- Create the sample job only once. It is published with weights totaling 100%.
INSERT INTO jobs (company_id, title, description, location, job_type, status, deadline)
SELECT @company_id, 'Junior Web Developer',
       'A sample junior role for testing job search, applications and skill matching.',
       'Remote', 'Internship', 'Published', DATE_ADD(CURDATE(), INTERVAL 30 DAY)
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM jobs
    WHERE company_id = @company_id AND title = 'Junior Web Developer'
);

SET @job_id = (
    SELECT id FROM jobs
    WHERE company_id = @company_id AND title = 'Junior Web Developer'
    ORDER BY id LIMIT 1
);

INSERT INTO job_skills (job_id, skill_id, weight) VALUES
(@job_id, @html_id, 40.00),
(@job_id, @css_id, 30.00),
(@job_id, @javascript_id, 20.00),
(@job_id, @sql_id, 10.00)
ON DUPLICATE KEY UPDATE weight = VALUES(weight);

-- Expected demo Match Score for this seeded student/job pair: 80%.
INSERT IGNORE INTO applications (job_id, student_id, status)
VALUES (@job_id, @student_id, 'Applied');
