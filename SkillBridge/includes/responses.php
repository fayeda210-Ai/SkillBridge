<?php
declare(strict_types=1);

/** Sends the common JSON response shape and stops the request. */
function json_response(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');

    $json = json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );

    if ($json === false) {
        http_response_code(500);
        echo '{"success":false,"message":"Could not encode response","errors":{}}';
        exit;
    }

    echo $json;
    exit;
}

function json_success(string $message = 'Operation completed', array $data = [], int $statusCode = 200): void
{
    json_response([
        'success' => true,
        'message' => $message,
        'data' => $data,
    ], $statusCode);
}

function json_error(string $message = 'Request failed', array $errors = [], int $statusCode = 400): void
{
    json_response([
        'success' => false,
        'message' => $message,
        'errors' => (object) $errors,
    ], $statusCode);
}

function require_http_method(string $expectedMethod): void
{
    $actualMethod = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($actualMethod !== strtoupper($expectedMethod)) {
        header('Allow: ' . strtoupper($expectedMethod));
        json_error('Method not allowed', [], 405);
    }
}
