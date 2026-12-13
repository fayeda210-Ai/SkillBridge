<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/app.php';

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$allowed = array_values(array_filter(array_map('trim', explode(',', (string) app_config('CORS_ALLOWED_ORIGINS', '')))));
if ($origin !== '' && in_array($origin, $allowed, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
    header('Access-Control-Max-Age: 600');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    if ($origin !== '' && !in_array($origin, $allowed, true)) {
        http_response_code(403);
        exit;
    }
    http_response_code(204);
    exit;
}
