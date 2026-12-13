<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$user = require_role('Student');
$jobId = positive_int_or_null($_GET['id'] ?? null);
if ($jobId === null) json_error('A valid job id is required', ['id' => 'Provide a positive integer.'], 422);
$jobStmt = db()->prepare("SELECT j.id, j.title FROM jobs j JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active' WHERE j.id = :id AND j.status = 'Published' AND (j.deadline IS NULL OR j.deadline >= CURDATE())");
$jobStmt->execute(['id' => $jobId]);
$job = $jobStmt->fetch();
if (!$job) json_error('Job not found', [], 404);
require_once dirname(__DIR__, 2) . '/includes/matching.php';
$match = calculate_match_score(db(), (int) $user['id'], $jobId);
json_success('Job match calculated', ['job' => $job, 'match' => $match]);
