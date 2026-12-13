<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');

$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
$offset = ($page - 1) * $perPage;
$unreadOnly = ($_GET['unread'] ?? '') === '1';
$where = $unreadOnly ? ' WHERE is_read = 0' : '';

$pdo = db();
$total = (int) $pdo->query('SELECT COUNT(*) FROM contact_messages' . $where)->fetchColumn();
$unread = (int) $pdo->query('SELECT COUNT(*) FROM contact_messages WHERE is_read = 0')->fetchColumn();

$stmt = $pdo->prepare(
    'SELECT id, name, email, subject, message, is_read, created_at
     FROM contact_messages' . $where . ' ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset'
);
$stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$messages = $stmt->fetchAll();
foreach ($messages as &$row) {
    $row['id'] = (int) $row['id'];
    $row['is_read'] = (bool) $row['is_read'];
}
unset($row);

json_success('Messages retrieved', [
    'messages' => $messages,
    'unread_count' => $unread,
    'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
]);
