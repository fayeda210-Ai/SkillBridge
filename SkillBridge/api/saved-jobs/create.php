<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$user = require_role('Student');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, ['job_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1]]);
if ($errors) json_error('Validation failed', $errors, 422);
$jobId = (int) $input['job_id'];
$pdo = db();

// Only jobs a student can actually see may be bookmarked.
$job = $pdo->prepare(
    "SELECT j.id FROM jobs j
     JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active'
     JOIN company_profiles cp ON cp.user_id = j.company_id AND cp.approval_status = 'Approved'
     WHERE j.id = :id AND j.status = 'Published' AND (j.deadline IS NULL OR j.deadline >= CURDATE())"
);
$job->execute(['id' => $jobId]);
if (!$job->fetchColumn()) json_error('Job is not available', [], 404);

try {
    $stmt = $pdo->prepare('INSERT INTO saved_jobs (student_id, job_id) VALUES (:student_id, :job_id)');
    $stmt->execute(['student_id' => $user['id'], 'job_id' => $jobId]);
    json_success('Job saved', ['job_id' => $jobId, 'saved' => true], 201);
} catch (PDOException $exception) {
    // The (student_id, job_id) primary key prevents saving the same job twice.
    if ($exception->getCode() === '23000') json_error('This job is already in your saved jobs', [], 409);
    throw $exception;
}
