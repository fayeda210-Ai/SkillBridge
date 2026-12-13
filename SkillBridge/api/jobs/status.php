<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('PATCH');
$user = require_role('Company', 'Admin');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, ['job_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1], 'status' => ['required' => true, 'type' => 'enum', 'values' => ['Published', 'Closed', 'Hidden']]]);
if ($errors) json_error('Validation failed', $errors, 422);
$pdo = db();
$jobStmt = $pdo->prepare('SELECT j.id, j.company_id, j.deadline, j.status, cp.approval_status FROM jobs j JOIN company_profiles cp ON cp.user_id = j.company_id WHERE j.id = :id');
$jobStmt->execute(['id' => (int) $input['job_id']]);
$job = $jobStmt->fetch();
if (!$job) json_error('Job not found', [], 404);
if ($user['role'] === 'Company' && (int) $job['company_id'] !== (int) $user['id']) json_error('You cannot modify this job', [], 403);
// Hidden is a moderation status: only an Admin can set it or lift it. A Company can use Closed to withdraw a job.
if ($user['role'] === 'Company') {
    if ($job['status'] === 'Hidden') json_error('This job was hidden by an administrator and cannot be changed.', [], 403);
    if ($input['status'] === 'Hidden') json_error('Only an administrator can hide a job. Use Closed instead.', [], 403);
}
if ($input['status'] === 'Published') {
    if ($job['approval_status'] !== 'Approved') json_error('Company approval is required before publishing jobs', [], 403);
    // A deadline is inclusive; jobs past their deadline cannot be published.
    if ($job['deadline'] !== null && $job['deadline'] < gmdate('Y-m-d')) {
        json_error('Job cannot be published', ['deadline' => 'The application deadline has already passed.'], 422);
    }

    $weightStmt = $pdo->prepare('SELECT COUNT(*) AS skill_count, COALESCE(SUM(weight), 0) AS total_weight FROM job_skills WHERE job_id = :id');
    $weightStmt->execute(['id' => (int) $input['job_id']]);
    $weights = $weightStmt->fetch();
    if ((int) $weights['skill_count'] < 1 || abs((float) $weights['total_weight'] - 100.0) > 0.001) json_error('Job cannot be published', ['skills' => 'Add job skills whose weights total exactly 100.'], 422);
}
$update = $pdo->prepare('UPDATE jobs SET status = :status WHERE id = :id');
$update->execute(['status' => $input['status'], 'id' => (int) $input['job_id']]);
json_success('Job status updated', ['job_id' => (int) $input['job_id'], 'status' => $input['status']]);
