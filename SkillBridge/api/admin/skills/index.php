<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
$user = require_role('Admin');
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rows = db()->query('SELECT id, name, created_at FROM skills ORDER BY name')->fetchAll();
    json_success('Skills retrieved', ['skills' => $rows]);
}
require_http_method('POST'); require_csrf_token();
$input = read_json_input(); $name = trim((string) ($input['name'] ?? ''));
if ($name === '' || strlen($name) > 100) json_error('Skill name must be between 1 and 100 characters', [], 422);
try { $stmt = db()->prepare('INSERT INTO skills (name) VALUES (:name)'); $stmt->execute(['name' => $name]); json_success('Skill created', ['skill_id' => (int) db()->lastInsertId(), 'name' => $name], 201); }
catch (PDOException $e) { if ($e->getCode() === '23000') json_error('Skill already exists', [], 409); throw $e; }
