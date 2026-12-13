<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$user = require_role('Student');
require_once dirname(__DIR__, 2) . '/includes/matching.php';
$pdo = db();
$stmt = $pdo->prepare(
    'SELECT a.id AS application_id, a.status AS application_status, a.applied_at, a.updated_at,
            j.id AS job_id, j.title, j.location, j.job_type, j.deadline, cp.company_name
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN company_profiles cp ON cp.user_id = j.company_id
     WHERE a.student_id = :student_id ORDER BY a.applied_at DESC'
);
$stmt->execute(['student_id' => $user['id']]);
$applications = $stmt->fetchAll();
foreach ($applications as &$application) {
    $application['match'] = calculate_match_score($pdo, (int) $user['id'], (int) $application['job_id']);
    // Canonical names shared with applications/company.php. application_status and title are kept for compatibility.
    $application['status'] = $application['application_status'];
    $application['job_title'] = $application['title'];
}
unset($application);
json_success('Your applications retrieved', ['applications' => $applications]);
