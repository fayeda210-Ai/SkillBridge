<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('DELETE'); require_role('Admin'); require_csrf_token();
$input = read_json_input(); $id = positive_int_or_null($input['skill_id'] ?? $_GET['skill_id'] ?? null);
if (!$id) json_error('Valid skill_id is required', [], 422);
try { $stmt = db()->prepare('DELETE FROM skills WHERE id = :id'); $stmt->execute(['id' => $id]); if (!$stmt->rowCount()) json_error('Skill not found', [], 404); json_success('Skill deleted'); }
catch (PDOException $e) { if ($e->getCode() === '23000') json_error('Skill is in use by students or jobs and cannot be deleted', [], 409); throw $e; }
