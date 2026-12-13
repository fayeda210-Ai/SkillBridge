<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$user = require_role('Company', 'Admin');
require_once dirname(__DIR__, 2) . '/includes/matching.php';
$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
$offset = ($page - 1) * $perPage;
$status = trim((string) ($_GET['status'] ?? ''));
$jobId = positive_int_or_null($_GET['job_id'] ?? null);
$q = trim((string) ($_GET['q'] ?? ''));
$conditions = [];
$params = [];
if ($user['role'] === 'Company') { $conditions[] = 'j.company_id = :company_id'; $params['company_id'] = (int) $user['id']; }
if ($status !== '') { $allowed = ['Applied','Under Review','Shortlisted','Accepted','Rejected']; if (!in_array($status, $allowed, true)) json_error('Invalid application status filter', [], 422); $conditions[] = 'a.status = :status'; $params['status'] = $status; }
if ($jobId !== null) { $conditions[] = 'j.id = :job_id'; $params['job_id'] = $jobId; }
if ($q !== '') { $conditions[] = '(sp.full_name LIKE :q_name OR j.title LIKE :q_title OR u.email LIKE :q_email)'; $like = '%' . $q . '%'; $params['q_name'] = $like; $params['q_title'] = $like; $params['q_email'] = $like; }
$where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
$base = ' FROM applications a JOIN jobs j ON j.id=a.job_id JOIN student_profiles sp ON sp.user_id=a.student_id JOIN users u ON u.id=a.student_id ' . $where;
$count = db()->prepare('SELECT COUNT(*)' . $base); $count->execute($params); $total = (int) $count->fetchColumn();
$sql = 'SELECT a.id AS application_id, a.status, a.applied_at, a.updated_at, j.id AS job_id, j.title AS job_title, a.student_id, sp.full_name, sp.university, sp.major, sp.bio, sp.cv_original_name, (sp.cv_storage_name IS NOT NULL) AS has_cv' . $base . ' ORDER BY a.applied_at DESC LIMIT :limit OFFSET :offset';
$stmt = db()->prepare($sql); foreach ($params as $key => $value) $stmt->bindValue(':' . $key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR); $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT); $stmt->bindValue(':offset', $offset, PDO::PARAM_INT); $stmt->execute();
$applications = $stmt->fetchAll();
foreach ($applications as &$application) { $application['match'] = calculate_match_score(db(), (int) $application['student_id'], (int) $application['job_id']); $application['student_id'] = (int) $application['student_id']; $application['has_cv'] = (bool) $application['has_cv']; }
unset($application);
json_success('Applications retrieved', ['applications' => $applications, 'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)]]);
