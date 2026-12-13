<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'PUT'], true)) json_error('Method not allowed', [], 405);
$user = require_role('Company');
$pdo = db();

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT company_name, description, website, approval_status, created_at, updated_at FROM company_profiles WHERE user_id = :id');
    $stmt->execute(['id' => $user['id']]);
    $profile = $stmt->fetch();
    if (!$profile) json_error('Company profile not found', [], 404);
    json_success('Company profile retrieved', ['profile' => $profile]);
}

require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'company_name' => ['required' => true, 'type' => 'string', 'min' => 2, 'max' => 180],
    'description' => ['type' => 'string', 'max' => 5000],
    'website' => ['type' => 'string', 'max' => 255],
]);
if (isset($input['website']) && trim((string) $input['website']) !== '' && !is_http_url($input['website'])) $errors['website'] = 'Provide a valid HTTP or HTTPS website URL.';
if ($errors) json_error('Validation failed', $errors, 422);
$stmt = $pdo->prepare('UPDATE company_profiles SET company_name = :name, description = :description, website = :website WHERE user_id = :id');
$stmt->execute([
    'name' => trim($input['company_name']),
    'description' => isset($input['description']) && trim($input['description']) !== '' ? trim($input['description']) : null,
    'website' => isset($input['website']) && trim($input['website']) !== '' ? trim($input['website']) : null,
    'id' => $user['id'],
]);
json_success('Company profile updated');
