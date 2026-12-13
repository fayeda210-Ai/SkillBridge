<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('PATCH');
$admin = require_role('Admin');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'user_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1],
    'status' => ['required' => true, 'type' => 'enum', 'values' => ['Active', 'Disabled']],
]);
if ($errors) json_error('Validation failed', $errors, 422);
$userId = (int) $input['user_id'];
if ($userId === (int) $admin['id'] && $input['status'] === 'Disabled') json_error('You cannot disable your own admin account.', [], 422);

$pdo = db();
$pdo->beginTransaction();
try {
    $check = $pdo->prepare('SELECT id, role, status FROM users WHERE id = :id FOR UPDATE');
    $check->execute(['id' => $userId]);
    $target = $check->fetch();
    if (!$target) {
        $pdo->rollBack();
        json_error('User not found.', [], 404);
    }

    // Never allow the system to lose its final active administrator.
    if ($target['role'] === 'Admin' && $target['status'] === 'Active' && $input['status'] === 'Disabled') {
        $activeAdmins = $pdo->query("SELECT id FROM users WHERE role = 'Admin' AND status = 'Active' FOR UPDATE")->fetchAll(PDO::FETCH_COLUMN);
        if (count($activeAdmins) <= 1) {
            $pdo->rollBack();
            json_error('The last active administrator cannot be disabled.', [], 409);
        }
    }

    $update = $pdo->prepare('UPDATE users SET status = :status WHERE id = :id');
    $update->execute(['status' => $input['status'], 'id' => $userId]);
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $exception;
}

json_success('User status updated', ['user_id' => $userId, 'status' => $input['status']]);
