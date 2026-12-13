<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/bootstrap.php';

require_http_method('GET');

try {
    db()->query('SELECT 1')->fetchColumn();
    json_success('API and database are ready', [
        'api' => 'ok',
        'database' => 'ok',
    ]);
} catch (Throwable $exception) {
    error_log('SkillBridge health check failed: ' . $exception->getMessage());
    json_error('Database connection is unavailable', [], 503);
}
