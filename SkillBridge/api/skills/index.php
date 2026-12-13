<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');

$stmt = db()->query('SELECT id, name FROM skills ORDER BY name ASC');
json_success('Skills retrieved', ['skills' => $stmt->fetchAll()]);
