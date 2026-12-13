<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('PATCH'); require_role('Admin'); require_csrf_token();
$input = read_json_input(); $id = positive_int_or_null($input['company_id'] ?? null); $status = $input['approval_status'] ?? '';
if (!$id || !in_array($status, ['Pending','Approved','Rejected'], true)) json_error('Valid company_id and approval_status are required', [], 422);
$stmt = db()->prepare("UPDATE company_profiles SET approval_status = :status WHERE user_id = :id"); $stmt->execute(['status' => $status, 'id' => $id]);
if (!$stmt->rowCount()) { $check = db()->prepare('SELECT user_id FROM company_profiles WHERE user_id = :id'); $check->execute(['id' => $id]); if (!$check->fetchColumn()) json_error('Company not found', [], 404); }
json_success('Company approval status updated', ['company_id' => $id, 'approval_status' => $status]);
