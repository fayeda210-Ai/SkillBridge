<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('DELETE');
$user = require_role('Company', 'Admin');
require_csrf_token();
$input = read_json_input();
$id = positive_int_or_null($input['job_id'] ?? $_GET['job_id'] ?? null);
if ($id === null) json_error('A valid job_id is required', [], 422);
$pdo = db();
$stmt = $pdo->prepare('SELECT id, company_id FROM jobs WHERE id = :id');
$stmt->execute(['id' => $id]);
$job = $stmt->fetch();
if (!$job) json_error('Job not found', [], 404);
if ($user['role'] === 'Company' && (int) $job['company_id'] !== (int) $user['id']) json_error('You cannot delete this job', [], 403);
$pdo->beginTransaction();
try {
    $pdo->prepare('DELETE FROM applications WHERE job_id = :id')->execute(['id' => $id]);
    $pdo->prepare('DELETE FROM job_skills WHERE job_id = :id')->execute(['id' => $id]);
    $pdo->prepare('DELETE FROM jobs WHERE id = :id')->execute(['id' => $id]);
    $pdo->commit();
} catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
json_success('Job and its applications deleted permanently');
