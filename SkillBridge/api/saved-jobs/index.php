<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_once dirname(__DIR__, 2) . '/includes/matching.php';
require_http_method('GET');
$user = require_role('Student');
$pdo = db();

// ?ids_only=1 -> just the saved job ids (used to draw bookmark buttons on job lists / details).
if (($_GET['ids_only'] ?? '') === '1') {
    $stmt = $pdo->prepare('SELECT job_id FROM saved_jobs WHERE student_id = :id ORDER BY created_at DESC');
    $stmt->execute(['id' => $user['id']]);
    json_success('Saved job ids retrieved', ['job_ids' => array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN))]);
}

$stmt = $pdo->prepare(
    "SELECT j.id, j.title, j.location, j.job_type, j.status, j.deadline, cp.company_name, sj.created_at AS saved_at,
            (j.status = 'Published'
             AND (j.deadline IS NULL OR j.deadline >= CURDATE())
             AND cp.approval_status = 'Approved' AND cu.status = 'Active') AS is_available
     FROM saved_jobs sj
     JOIN jobs j ON j.id = sj.job_id
     JOIN company_profiles cp ON cp.user_id = j.company_id
     JOIN users cu ON cu.id = j.company_id
     WHERE sj.student_id = :id
     ORDER BY sj.created_at DESC, j.id DESC"
);
$stmt->execute(['id' => $user['id']]);
$jobs = $stmt->fetchAll();

foreach ($jobs as &$job) {
    $job['id'] = (int) $job['id'];
    $job['is_available'] = (bool) $job['is_available'];
    $match = calculate_match_score($pdo, (int) $user['id'], $job['id']);
    $job['match_score'] = $match['score'];
    $job['skills'] = array_merge($match['matched_skills'], $match['missing_skills']);
}
unset($job);

json_success('Saved jobs retrieved', ['jobs' => $jobs]);
