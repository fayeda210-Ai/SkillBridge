<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$user = require_role('Company');

$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
$offset = ($page - 1) * $perPage;
$status = trim((string) ($_GET['status'] ?? ''));
if ($status !== '' && !in_array($status, ['Published', 'Closed', 'Hidden'], true)) {
    json_error('Invalid status filter.', ['status' => 'Use Published, Closed or Hidden.'], 422);
}

$where = 'j.company_id = :company_id';
$params = ['company_id' => (int) $user['id']];
if ($status !== '') {
    $where .= ' AND j.status = :status';
    $params['status'] = $status;
}

$pdo = db();
$count = $pdo->prepare("SELECT COUNT(*) FROM jobs j WHERE $where");
$count->execute($params);
$total = (int) $count->fetchColumn();

$stmt = $pdo->prepare(
    "SELECT j.id, j.title, j.description, j.location, j.job_type, j.status, j.deadline,
            j.created_at, j.updated_at,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications_count,
            (j.deadline IS NOT NULL AND j.deadline < CURDATE()) AS is_expired
     FROM jobs j
     WHERE $where
     ORDER BY j.created_at DESC, j.id DESC
     LIMIT :limit OFFSET :offset"
);
foreach ($params as $key => $value) {
    $stmt->bindValue(':' . $key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
}
$stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$jobs = $stmt->fetchAll();

// Load the weighted skills of all returned jobs with one extra query.
$skillsByJob = [];
if ($jobs) {
    $ids = array_map(static fn(array $job): int => (int) $job['id'], $jobs);
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $skillStmt = $pdo->prepare(
        "SELECT js.job_id, s.id, s.name, js.weight
         FROM job_skills js JOIN skills s ON s.id = js.skill_id
         WHERE js.job_id IN ($placeholders)
         ORDER BY s.name"
    );
    $skillStmt->execute($ids);
    foreach ($skillStmt->fetchAll() as $row) {
        $skillsByJob[(int) $row['job_id']][] = [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'weight' => (float) $row['weight'],
        ];
    }
}

foreach ($jobs as &$job) {
    $job['id'] = (int) $job['id'];
    $job['applications_count'] = (int) $job['applications_count'];
    $job['is_expired'] = (bool) $job['is_expired'];
    $job['skills'] = $skillsByJob[$job['id']] ?? [];
}
unset($job);

json_success('Your jobs retrieved', [
    'jobs' => $jobs,
    'pagination' => [
        'page' => $page,
        'per_page' => $perPage,
        'total' => $total,
        'pages' => (int) ceil($total / $perPage),
    ],
]);
