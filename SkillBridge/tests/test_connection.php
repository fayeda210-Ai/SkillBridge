<?php
declare(strict_types=1);

// Run only from CLI: php tests/test_connection.php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit('Not found');
}

require_once dirname(__DIR__) . '/config/database.php';

try {
    $pdo = db();
    $result = $pdo->query('SELECT DATABASE() AS database_name, VERSION() AS server_version')->fetch();

    echo "Connection successful.\n";
    echo 'Database: ' . ($result['database_name'] ?? 'unknown') . "\n";
    echo 'MySQL/MariaDB version: ' . ($result['server_version'] ?? 'unknown') . "\n";
    exit(0);
} catch (Throwable $exception) {
    fwrite(STDERR, "Connection failed.\n" . $exception->getMessage() . "\n");
    if ($exception->getPrevious() !== null) {
        fwrite(STDERR, 'Driver detail: ' . $exception->getPrevious()->getMessage() . "\n");
    }
    exit(1);
}
