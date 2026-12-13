<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');

$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
$offset = ($page - 1) * $perPage;
$status = trim((string) ($_GET['status'] ?? ''));
$keyword = trim((string) ($_GET['q'] ?? ''));
if ($status !== '' && !in_array($status, ['Published', 'Closed', 'Hidden'], true)) {
    json_error('Invalid status filter.', ['status' => 'Use Published, Closed or Hidden.'], 422);
}

$where = [];
$params = [];
if ($status !== '') {
    $where[] = 'j.status = :status';
    $params['status'] = $status;
}
if ($keyword !== '') {
    $where[] = '(j.title LIKE :q_title OR cp.company_name LIKE :q_company)';
    $params['q_title'] = '%' . $keyword . '%';
    $params['q_company'] = '%' . $keyword . '%';
}
$whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

$pdo = db();
$from = ' FROM jobs j
          JOIN company_profiles cp ON cp.user_id = j.company_id
          JOIN users cu ON cu.id = j.company_id';
$count = $pdo->prepare('SELECT COUNT(*)' . $from . $whereSql);
$count->execute($params);
$total = (int) $count->fetchColumn();

$stmt = $pdo->prepare(
    'SELECT j.id, j.title, j.location, j.job_type, j.status, j.deadline, j.created_at, j.updated_at,
            j.company_id, cp.company_name, cu.status AS company_status,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications_count,
            (j.deadline IS NOT NULL AND j.deadline < CURDATE()) AS is_expired'
    . $from . $whereSql . ' ORDER BY j.created_at DESC, j.id DESC LIMIT :limit OFFSET :offset'
);
foreach ($params as $key => $value) {
    $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
}
$stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$jobs = $stmt->fetchAll();
foreach ($jobs as &$job) {
    $job['id'] = (int) $job['id'];
    $job['company_id'] = (int) $job['company_id'];
    $job['applications_count'] = (int) $job['applications_count'];
    $job['is_expired'] = (bool) $job['is_expired'];
}
unset($job);

json_success('Jobs retrieved', [
    'jobs' => $jobs,
    'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
]);
