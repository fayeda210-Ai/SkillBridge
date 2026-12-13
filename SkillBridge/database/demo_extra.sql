-- SkillBridge presentation data (run AFTER schema.sql and seed.sql; database.sql already contains all three).
-- Adds more skills, two approved companies with jobs, one PENDING company (so the Admin can approve it live),
-- a second student and a few applications in different statuses.
-- Every account below uses the same demo passwords as seed.sql:
--   Student@123 (students) / Company@123 (companies). See Demo_Accounts.md.

USE skillbridge;
SET NAMES utf8mb4;

INSERT IGNORE INTO skills (name) VALUES
('Python'), ('Java'), ('React'), ('Node.js'), ('MySQL'), ('Git'), ('UI/UX Design'), ('Figma'),
('Laravel'), ('Flutter'), ('Data Analysis'), ('Communication'), ('Teamwork'), ('Problem Solving');

-- Reuse the password hashes already used in seed.sql (same passwords).
SET @student_hash = (SELECT password_hash FROM users WHERE email = 'demo.student@skillbridge.local' LIMIT 1);
SET @company_hash = (SELECT password_hash FROM users WHERE email = 'demo.company@skillbridge.local' LIMIT 1);

INSERT IGNORE INTO users (email, password_hash, role, status, email_verified_at) VALUES
('sara.student@skillbridge.local',  @student_hash, 'Student', 'Active', UTC_TIMESTAMP()),
('omar.student@skillbridge.local',  @student_hash, 'Student', 'Active', UTC_TIMESTAMP()),
('technova.company@skillbridge.local', @company_hash, 'Company', 'Active', UTC_TIMESTAMP()),
('newstartup.company@skillbridge.local', @company_hash, 'Company', 'Active', UTC_TIMESTAMP());

SET @sara   = (SELECT id FROM users WHERE email = 'sara.student@skillbridge.local');
SET @omar   = (SELECT id FROM users WHERE email = 'omar.student@skillbridge.local');
SET @demo_s = (SELECT id FROM users WHERE email = 'demo.student@skillbridge.local');
SET @demo_c = (SELECT id FROM users WHERE email = 'demo.company@skillbridge.local');
SET @nova   = (SELECT id FROM users WHERE email = 'technova.company@skillbridge.local');
SET @newco  = (SELECT id FROM users WHERE email = 'newstartup.company@skillbridge.local');

INSERT INTO student_profiles (user_id, full_name, university, major, bio) VALUES
(@sara, 'Sara Ahmed', 'Damanhur University', 'Computer Science', 'Front-end enthusiast who loves building clean interfaces.'),
(@omar, 'Omar Hassan', 'Damanhur University', 'Information Systems', 'Interested in databases and backend development.')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO company_profiles (user_id, company_name, description, website, approval_status) VALUES
(@nova,  'TechNova Solutions', 'Software house building web and mobile products.', 'https://technova.example', 'Approved'),
(@newco, 'New Startup Labs',   'A brand-new startup waiting for admin approval.', 'https://newstartup.example', 'Pending')
ON DUPLICATE KEY UPDATE company_name = VALUES(company_name);

UPDATE company_profiles SET description = 'Software company that hires interns every semester.' WHERE user_id = @demo_c AND description LIKE 'A sample company%';

-- Skill ids by name
SET @html = (SELECT id FROM skills WHERE name='HTML');       SET @css  = (SELECT id FROM skills WHERE name='CSS');
SET @js   = (SELECT id FROM skills WHERE name='JavaScript'); SET @sql_ = (SELECT id FROM skills WHERE name='SQL');
SET @php  = (SELECT id FROM skills WHERE name='PHP');        SET @react = (SELECT id FROM skills WHERE name='React');
SET @mysql_ = (SELECT id FROM skills WHERE name='MySQL');    SET @git  = (SELECT id FROM skills WHERE name='Git');
SET @figma = (SELECT id FROM skills WHERE name='Figma');     SET @ux   = (SELECT id FROM skills WHERE name='UI/UX Design');
SET @python = (SELECT id FROM skills WHERE name='Python');   SET @data = (SELECT id FROM skills WHERE name='Data Analysis');
SET @node = (SELECT id FROM skills WHERE name='Node.js');    SET @team = (SELECT id FROM skills WHERE name='Teamwork');

INSERT IGNORE INTO student_skills (student_id, skill_id) VALUES
(@sara, @html), (@sara, @css), (@sara, @js), (@sara, @react), (@sara, @figma), (@sara, @git),
(@omar, @php), (@omar, @sql_), (@omar, @mysql_), (@omar, @git), (@omar, @python);

-- Jobs (inserted once, matched by company + title). Weights of each job total exactly 100.
INSERT INTO jobs (company_id, title, description, location, job_type, status, deadline)
SELECT x.cid, x.title, x.descr, x.loc, x.jtype, 'Published', DATE_ADD(CURDATE(), INTERVAL x.days DAY) FROM (
  SELECT @demo_c AS cid, 'Front-End Developer Intern' AS title, 'Build responsive pages with HTML, CSS, JavaScript and React. You will work with the design team and ship real features.' AS descr, 'Cairo' AS loc, 'Internship' AS jtype, 45 AS days
  UNION ALL SELECT @demo_c, 'Backend PHP Developer', 'Design and maintain PHP REST APIs and MySQL databases for our products. Git workflow and clean code are expected.', 'Remote', 'Full-time', 60
  UNION ALL SELECT @nova, 'UI/UX Design Intern', 'Create wireframes and prototypes in Figma and collaborate with front-end developers to deliver pixel-perfect screens.', 'Alexandria', 'Internship', 30
  UNION ALL SELECT @nova, 'Data Analyst Trainee', 'Clean and analyse data with Python and SQL, then present insights with simple dashboards to the team.', 'Remote', 'Part-time', 40
) x WHERE NOT EXISTS (SELECT 1 FROM jobs j WHERE j.company_id = x.cid AND j.title = x.title);

SET @j_front = (SELECT id FROM jobs WHERE company_id=@demo_c AND title='Front-End Developer Intern' LIMIT 1);
SET @j_back  = (SELECT id FROM jobs WHERE company_id=@demo_c AND title='Backend PHP Developer' LIMIT 1);
SET @j_ux    = (SELECT id FROM jobs WHERE company_id=@nova   AND title='UI/UX Design Intern' LIMIT 1);
SET @j_data  = (SELECT id FROM jobs WHERE company_id=@nova   AND title='Data Analyst Trainee' LIMIT 1);

INSERT IGNORE INTO job_skills (job_id, skill_id, weight) VALUES
(@j_front, @html, 25), (@j_front, @css, 25), (@j_front, @js, 30), (@j_front, @react, 20),
(@j_back,  @php, 40),  (@j_back,  @mysql_, 30), (@j_back, @sql_, 15), (@j_back, @git, 15),
(@j_ux,    @figma, 40),(@j_ux,    @ux, 40),    (@j_ux,   @css, 20),
(@j_data,  @python, 40),(@j_data, @sql_, 30),  (@j_data, @data, 30);

-- Applications in different statuses so every screen has something to show.
INSERT IGNORE INTO applications (job_id, student_id, status) VALUES
(@j_front, @sara, 'Shortlisted'),
(@j_front, @demo_s, 'Applied'),
(@j_back,  @omar, 'Under Review'),
(@j_ux,    @sara, 'Applied'),
(@j_data,  @omar, 'Applied');
