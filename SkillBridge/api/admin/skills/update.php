<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('PATCH'); require_role('Admin'); require_csrf_token();
$input = read_json_input(); $id = positive_int_or_null($input['skill_id'] ?? null); $name = trim((string) ($input['name'] ?? ''));
if (!$id || $name === '' || strlen($name) > 100) json_error('Valid skill_id and name are required', [], 422);
try { $stmt = db()->prepare('UPDATE skills SET name = :name WHERE id = :id'); $stmt->execute(['name' => $name, 'id' => $id]); if (!$stmt->rowCount()) { $check = db()->prepare('SELECT id FROM skills WHERE id = :id'); $check->execute(['id' => $id]); if (!$check->fetchColumn()) json_error('Skill not found', [], 404); } json_success('Skill updated'); }
catch (PDOException $e) { if ($e->getCode() === '23000') json_error('Skill name already exists', [], 409); throw $e; }
