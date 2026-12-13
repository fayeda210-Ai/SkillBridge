<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');
$status = (string) ($_GET['approval_status'] ?? 'Pending');
if (!in_array($status, ['Pending','Approved','Rejected','All'], true)) json_error('Invalid approval_status', [], 422);
$sql = 'SELECT u.id AS company_id, u.email, u.status AS account_status, cp.company_name, cp.website, cp.approval_status, cp.created_at FROM company_profiles cp JOIN users u ON u.id=cp.user_id';
if ($status !== 'All') $sql .= ' WHERE cp.approval_status = :status';
$sql .= ' ORDER BY cp.created_at DESC';
$stmt = db()->prepare($sql); if ($status !== 'All') $stmt->execute(['status' => $status]); else $stmt->execute();
json_success('Companies retrieved', ['companies' => $stmt->fetchAll()]);
