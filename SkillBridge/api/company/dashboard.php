<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_once dirname(__DIR__, 2) . '/includes/matching.php';
require_http_method('GET');
$user = require_role('Company');
$pdo = db();
$companyId = (int) $user['id'];

$profile = $pdo->prepare('SELECT company_name, approval_status FROM company_profiles WHERE user_id = :id');
$profile->execute(['id' => $companyId]);
$company = $profile->fetch();
if (!$company) json_error('Company profile not found', [], 404);

$counts = ['Published' => 0, 'Closed' => 0, 'Hidden' => 0];
$stmt = $pdo->prepare('SELECT status, COUNT(*) AS c FROM jobs WHERE company_id = :id GROUP BY status');
$stmt->execute(['id' => $companyId]);
foreach ($stmt->fetchAll() as $row) $counts[(string) $row['status']] = (int) $row['c'];

$applicants = $pdo->prepare('SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = :id');
$applicants->execute(['id' => $companyId]);

$recent = $pdo->prepare(
    'SELECT a.id AS application_id, a.status, a.applied_at, a.student_id, sp.full_name, j.id AS job_id, j.title AS job_title
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN student_profiles sp ON sp.user_id = a.student_id
     WHERE j.company_id = :id
     ORDER BY a.applied_at DESC, a.id DESC LIMIT 5'
);
$recent->execute(['id' => $companyId]);
$recentRows = $recent->fetchAll();
foreach ($recentRows as &$row) {
    $row['student_id'] = (int) $row['student_id'];
    $row['match'] = calculate_match_score($pdo, $row['student_id'], (int) $row['job_id']);
}
unset($row);

json_success('Company dashboard retrieved', [
    'company_name' => (string) $company['company_name'],
    'approval_status' => (string) $company['approval_status'],
    'statistics' => [
        'published_jobs' => $counts['Published'],
        'closed_jobs' => $counts['Closed'],
        'hidden_jobs' => $counts['Hidden'],
        'applicants' => (int) $applicants->fetchColumn(),
    ],
    'recent_applications' => $recentRows,
]);
