<?php
declare(strict_types=1);

require_once __DIR__ . '/app.php';

/**
 * Returns a shared PDO connection.
 * Configure DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASS in config/local.php (or as environment variables).
 * Local Laragon defaults (root, empty password) are used when nothing is configured.
 */
function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = app_config('DB_HOST', '127.0.0.1');
    $port = app_config('DB_PORT', '3306');
    $database = app_config('DB_NAME', 'skillbridge');
    $username = app_config('DB_USER', 'root');
    $password = app_config('DB_PASS', '');
    $charset = 'utf8mb4';

    if (!ctype_digit((string) $port) || (int) $port < 1 || (int) $port > 65535) {
        throw new RuntimeException('Invalid DB_PORT configuration.');
    }

    if (!preg_match('/^[a-zA-Z0-9_]+$/', $database)) {
        throw new RuntimeException('Invalid DB_NAME configuration.');
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        $host,
        $port,
        $database,
        $charset
    );

    try {
        $pdo = new PDO($dsn, $username, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        // Use UTC for NOW(), CURDATE() and TIMESTAMP columns, whatever the OS/MySQL timezone is.
        // This keeps database dates consistent with PHP (date_default_timezone_set('UTC')).
        $pdo->exec("SET time_zone = '+00:00'");
    } catch (PDOException $exception) {
        // Keep technical connection details out of HTTP responses.
        throw new RuntimeException(
            'Database connection failed. Check the database server, credentials and pdo_mysql extension.',
            0,
            $exception
        );
    }

    return $pdo;
}
