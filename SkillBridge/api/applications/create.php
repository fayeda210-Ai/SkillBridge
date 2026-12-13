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
$job = $pdo->prepare("SELECT j.id FROM jobs j JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active' JOIN company_profiles cp ON cp.user_id = j.company_id AND cp.approval_status = 'Approved' WHERE j.id = :id AND j.status = 'Published' AND (j.deadline IS NULL OR j.deadline >= CURDATE())");
$job->execute(['id' => $jobId]);
if (!$job->fetchColumn()) json_error('Job is not available for applications', [], 404);
try {
    $stmt = $pdo->prepare("INSERT INTO applications (job_id, student_id, status) VALUES (:job_id, :student_id, 'Applied')");
    $stmt->execute(['job_id' => $jobId, 'student_id' => $user['id']]);
    json_success('Application submitted', ['application_id' => (int) $pdo->lastInsertId(), 'job_id' => $jobId, 'status' => 'Applied'], 201);
} catch (PDOException $exception) {
    if ($exception->getCode() === '23000') json_error('You have already applied to this job', [], 409);
    throw $exception;
}
