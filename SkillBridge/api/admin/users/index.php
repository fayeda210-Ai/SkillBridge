<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');
$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
$offset = ($page - 1) * $perPage;
$role = isset($_GET['role']) ? trim((string) $_GET['role']) : '';
$status = isset($_GET['status']) ? trim((string) $_GET['status']) : '';
if ($role !== '' && !in_array($role, ['Student', 'Company', 'Admin'], true)) json_error('Invalid role filter.', [], 422);
if ($status !== '' && !in_array($status, ['Active', 'Disabled'], true)) json_error('Invalid status filter.', [], 422);
$where = [];
$params = [];
if ($role !== '') { $where[] = 'u.role = :role'; $params['role'] = $role; }
if ($status !== '') { $where[] = 'u.status = :status'; $params['status'] = $status; }
$q = isset($_GET['q']) ? trim((string) $_GET['q']) : '';
if ($q !== '') {
    $where[] = '(u.email LIKE :q_email OR sp.full_name LIKE :q_student OR cp.company_name LIKE :q_company)';
    $like = '%' . $q . '%';
    $params['q_email'] = $like; $params['q_student'] = $like; $params['q_company'] = $like;
}
$whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
$pdo = db();
$count = $pdo->prepare('SELECT COUNT(*) FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN company_profiles cp ON cp.user_id = u.id' . $whereSql);
$count->execute($params);
$total = (int) $count->fetchColumn();
$sql = 'SELECT u.id, u.email, u.role, u.status, u.email_verified_at, u.created_at,
        sp.full_name, cp.company_name
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        LEFT JOIN company_profiles cp ON cp.user_id = u.id' . $whereSql .
        ' ORDER BY u.created_at DESC, u.id DESC LIMIT :limit OFFSET :offset';
$stmt = $pdo->prepare($sql);
foreach ($params as $key => $value) $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
$stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
json_success('Users retrieved', [
    'users' => $stmt->fetchAll(),
    'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
]);
