<?php
declare(strict_types=1);

/**
 * Reads a configuration value.
 * Priority: real environment variable -> config/local.php -> default.
 * config/local.php is a plain PHP file that returns an array (see config/local.example.php),
 * so it also works on Windows/Laragon where setting environment variables is awkward.
 */
function app_config(string $key, ?string $default = null): ?string
{
    static $local = null;

    if ($local === null) {
        $local = [];
        $file = __DIR__ . '/local.php';
        if (is_file($file)) {
            $loaded = require $file;
            if (is_array($loaded)) {
                $local = $loaded;
            }
        }
    }

    $env = getenv($key);
    if ($env !== false && $env !== '') {
        return (string) $env;
    }
    if (array_key_exists($key, $local) && $local[$key] !== null) {
        return (string) $local[$key];
    }
    return $default;
}

/** True when the project runs in presentation/demo mail mode (no real e-mail is sent). */
function is_demo_mail_mode(): bool
{
    return strtolower((string) app_config('MAIL_MODE', 'mail')) === 'demo';
}
