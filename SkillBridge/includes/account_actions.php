<?php
declare(strict_types=1);

function create_account_action_token(PDO $pdo, int $userId, string $purpose, int $ttlSeconds): string
{
    if ($ttlSeconds < 60 || $ttlSeconds > 604800) throw new InvalidArgumentException('Invalid account token lifetime.');
    $token = bin2hex(random_bytes(32));
    $pdo->prepare('DELETE FROM account_action_tokens WHERE user_id = :id AND purpose = :purpose')->execute(['id' => $userId, 'purpose' => $purpose]);
    $stmt = $pdo->prepare('INSERT INTO account_action_tokens (user_id, token_hash, purpose, expires_at) VALUES (:id, :hash, :purpose, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ' . $ttlSeconds . ' SECOND))');
    $stmt->bindValue(':id', $userId, PDO::PARAM_INT);
    $stmt->bindValue(':hash', hash('sha256', $token));
    $stmt->bindValue(':purpose', $purpose);
    $stmt->execute();
    return $token;
}

/**
 * Sends (or, in demo mode, stores) a verification / password-reset message.
 * Demo mode (MAIL_MODE=demo) never contacts a mail server: the message is saved in
 * storage/mail/outbox.jsonl and shown by /demo-mailbox.html. The token is still required
 * to verify an e-mail or reset a password, so the security check is not skipped.
 */
function send_account_action_email(string $email, string $subject, string $url, ?string $purpose = null, ?string $token = null): bool
{
    if (is_demo_mail_mode()) {
        return write_demo_outbox($email, $subject, $url, $purpose, $token);
    }

    $from = (string) app_config('MAIL_FROM', '');
    if ($from === '' || !filter_var($from, FILTER_VALIDATE_EMAIL)) {
        error_log('SkillBridge mail not sent: configure MAIL_FROM and a working PHP mail transport (or set MAIL_MODE=demo).');
        return false;
    }
    $body = "Use the following secure link. It expires automatically and can only be used once:\n\n" . $url . "\n\nIf you did not request this, ignore this message.";
    return @mail($email, $subject, $body, "From: {$from}\r\nContent-Type: text/plain; charset=UTF-8");
}

function demo_outbox_path(): string
{
    return dirname(__DIR__) . '/storage/mail/outbox.jsonl';
}

function write_demo_outbox(string $email, string $subject, string $url, ?string $purpose, ?string $token): bool
{
    $path = demo_outbox_path();
    $dir = dirname($path);
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        error_log('SkillBridge demo mailbox directory could not be created.');
        return false;
    }
    $line = json_encode([
        'sent_at' => gmdate('c'),
        'to' => $email,
        'subject' => $subject,
        'purpose' => $purpose,
        'token' => $token,
        'url' => $url,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($line === false) {
        return false;
    }

    // Keep the demo file small: retain only the latest 200 messages.
    if (is_file($path) && filesize($path) > 400000) {
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
        file_put_contents($path, implode(PHP_EOL, array_slice($lines, -200)) . PHP_EOL, LOCK_EX);
    }
    return file_put_contents($path, $line . PHP_EOL, FILE_APPEND | LOCK_EX) !== false;
}

/** Base URL used in e-mail links: APP_URL when configured, otherwise scheme + host + project folder. */
function account_action_base_url(): string
{
    $configured = trim((string) app_config('APP_URL', ''));
    if ($configured !== '') return rtrim($configured, '/');
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
    if (!preg_match('/^[A-Za-z0-9.\-:\[\]]+$/', $host)) $host = 'localhost';
    // /SkillBridge/api/auth/register.php -> /SkillBridge
    $script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
    $pos = strpos($script, '/api/');
    $folder = $pos === false ? '' : substr($script, 0, $pos);
    return $scheme . '://' . $host . rtrim($folder, '/');
}

function account_action_url(string $purpose, string $token): string
{
    $path = $purpose === 'password_reset'
        ? (string) app_config('RESET_PASSWORD_PATH', '/reset-password')
        : (string) app_config('VERIFY_EMAIL_PATH', '/verify-email');
    return account_action_base_url() . '/' . ltrim($path, '/') . '?token=' . rawurlencode($token);
}
