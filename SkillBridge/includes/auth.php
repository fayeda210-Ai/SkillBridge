<?php
declare(strict_types=1);


/** Session policy: 30 minutes idle, 12 hours absolute lifetime. */
const SKILLBRIDGE_IDLE_TIMEOUT = 1800;
const SKILLBRIDGE_ABSOLUTE_TIMEOUT = 43200;

/**
 * Enforce server-side session lifetime on every request that bootstraps the API.
 * Legacy authenticated sessions without timestamps are invalidated safely.
 */
function enforce_session_lifetime(): void
{
    if (!isset($_SESSION['user'])) {
        return;
    }

    $now = time();
    $createdAt = $_SESSION['auth_created_at'] ?? null;
    $lastActivity = $_SESSION['last_activity_at'] ?? null;

    if (!is_int($createdAt) || !is_int($lastActivity)
        || ($now - $lastActivity) > SKILLBRIDGE_IDLE_TIMEOUT
        || ($now - $createdAt) > SKILLBRIDGE_ABSOLUTE_TIMEOUT
        || $lastActivity > $now || $createdAt > $now) {
        // Drop the expired login but keep the request alive with a fresh anonymous session.
        // Public endpoints (job list, CSRF bootstrap, ...) keep working; protected endpoints answer
        // 401 "Session expired" through require_auth() / require_csrf_token().
        $_SESSION = [];
        session_regenerate_id(true);
        session_was_expired(true);
        return;
    }

    $_SESSION['last_activity_at'] = $now;
}

// True when the current request arrived with a login that has just expired.
function session_was_expired(?bool $set = null): bool
{
    static $expired = false;
    if ($set !== null) {
        $expired = $set;
    }
    return $expired;
}

/** Client IP used only as a rate-limit key; do not trust forwarded headers by default. */
function auth_client_ip(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : 'unknown';
}

/** Stable, non-reversible identifiers for login throttling. */
function login_rate_limit_keys(string $email, string $ip): array
{
    return [
        hash('sha256', "email-ip\\0" . strtolower(trim($email)) . "\\0" . $ip),
        hash('sha256', "ip\\0" . $ip),
    ];
}

/**
 * Atomically checks throttles. Limits: 5 failures per email+IP and 20 per IP
 * in a rolling 15-minute window; a reached limit blocks for 15 minutes.
 */
function assert_login_not_rate_limited(PDO $pdo, array $keys): void
{
    $statement = $pdo->prepare(
        'SELECT attempts, window_started_at, blocked_until
         FROM auth_login_attempts WHERE identifier_hash = :key'
    );

    foreach ($keys as $key) {
        $statement->execute([':key' => $key]);
        $row = $statement->fetch();
        if (!$row) {
            continue;
        }

        $now = time();
        $blockedUntil = $row['blocked_until'] !== null ? strtotime((string) $row['blocked_until']) : false;
        $windowStarted = strtotime((string) $row['window_started_at']);

        if (($blockedUntil !== false && $blockedUntil > $now)
            || ($windowStarted !== false && ($now - $windowStarted) < 900
                && (int) $row['attempts'] >= 5 && $key === $keys[0])
            || ($windowStarted !== false && ($now - $windowStarted) < 900
                && (int) $row['attempts'] >= 20 && $key === $keys[1])) {
            json_error('Too many login attempts. Please try again later.', [], 429);
        }
    }
}

/** Record failed login against both per-account/IP and per-IP buckets. */
function record_login_failure(PDO $pdo, array $keys): void
{
    $pdo->beginTransaction();
    try {
        foreach ($keys as $index => $key) {
            // Insert the bucket first so concurrent requests can lock the same row.
            $insert = $pdo->prepare(
                'INSERT IGNORE INTO auth_login_attempts
                    (identifier_hash, attempts, window_started_at, blocked_until)
                 VALUES (:key, 0, UTC_TIMESTAMP(), NULL)'
            );
            $insert->execute([':key' => $key]);

            $select = $pdo->prepare(
                'SELECT attempts, window_started_at FROM auth_login_attempts
                 WHERE identifier_hash = :key FOR UPDATE'
            );
            $select->execute([':key' => $key]);
            $row = $select->fetch();

            $windowStart = strtotime((string) $row['window_started_at']);
            $now = time();
            $attempts = ($windowStart === false || ($now - $windowStart) >= 900)
                ? 0 : (int) $row['attempts'];
            $attempts++;

            $limit = $index === 0 ? 5 : 20;
            $blockedUntil = $attempts >= $limit
                ? gmdate('Y-m-d H:i:s', $now + 900)
                : null;

            $update = $pdo->prepare(
                'UPDATE auth_login_attempts
                 SET attempts = :attempts,
                     window_started_at = CASE
                         WHEN :reset_window = 1 THEN UTC_TIMESTAMP()
                         ELSE window_started_at
                     END,
                     blocked_until = :blocked_until,
                     updated_at = UTC_TIMESTAMP()
                 WHERE identifier_hash = :key'
            );
            $update->execute([
                ':attempts' => $attempts,
                ':reset_window' => ($windowStart === false || ($now - $windowStart) >= 900) ? 1 : 0,
                ':blocked_until' => $blockedUntil,
                ':key' => $key,
            ]);
        }
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $exception;
    }
}

/** Clear the account+IP bucket after successful authentication. */
function clear_login_failure(PDO $pdo, string $key): void
{
    $statement = $pdo->prepare('DELETE FROM auth_login_attempts WHERE identifier_hash = :key');
    $statement->execute([':key' => $key]);
}


/** Returns the authenticated user stored in the PHP session, if any. */
function current_user(): ?array
{
    $user = $_SESSION['user'] ?? null;
    return is_array($user) ? $user : null;
}

/** Creates a fresh session after successful password verification. */
function establish_user_session(array $user): void
{
    $required = ['id', 'email', 'role', 'status'];
    foreach ($required as $key) {
        if (!array_key_exists($key, $user)) {
            throw new InvalidArgumentException('Missing user session field: ' . $key);
        }
    }

    session_regenerate_id(true);

    $_SESSION['user'] = [
        'id' => (int) $user['id'],
        'email' => (string) $user['email'],
        'role' => (string) $user['role'],
        'status' => (string) $user['status'],
    ];

    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    $_SESSION['auth_created_at'] = time();
    $_SESSION['last_activity_at'] = time();
}

/** Requires a valid active session. Returns the current user. */
function require_auth(): array
{
    $user = current_user();

    if ($user === null) {
        json_error(session_was_expired() ? 'Session expired. Please sign in again.' : 'Authentication required', [], 401);
    }

    // Re-check the account on every authenticated request so an Admin disabling
    // an account (or a role change) takes effect for already-open sessions too.
    $statement = db()->prepare('SELECT id, email, role, status FROM users WHERE id = :id LIMIT 1');
    $statement->execute(['id' => (int) ($user['id'] ?? 0)]);
    $freshUser = $statement->fetch();

    if (!$freshUser || $freshUser['status'] !== 'Active') {
        destroy_user_session();
        json_error('This account is unavailable or disabled', [], 403);
    }

    $_SESSION['user'] = [
        'id' => (int) $freshUser['id'],
        'email' => (string) $freshUser['email'],
        'role' => (string) $freshUser['role'],
        'status' => (string) $freshUser['status'],
    ];

    return $_SESSION['user'];
}

/** Requires an authenticated user whose role is in the supplied list. */
function require_role(string ...$allowedRoles): array
{
    $user = require_auth();

    if (!in_array((string) ($user['role'] ?? ''), $allowedRoles, true)) {
        json_error('You do not have permission to perform this action', [], 403);
    }

    return $user;
}

/** Returns (and creates when needed) the CSRF token for the current session. */
function csrf_token(): string
{
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

/** Validates X-CSRF-Token on session-authenticated state-changing requests. */
function require_csrf_token(): void
{
    // A stale token after an expired login is reported as an expired session, not as a CSRF attack.
    if (session_was_expired()) {
        json_error('Session expired. Please sign in again.', [], 401);
    }
    $expected = $_SESSION['csrf_token'] ?? '';
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

    if (!is_string($expected) || $expected === '' || !is_string($provided) || $provided === '' || !hash_equals($expected, $provided)) {
        json_error('CSRF token validation failed', [], 403);
    }
}

/** Destroys the current session and expires its cookie. */
function destroy_user_session(): void
{
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => (bool) $params['secure'],
            'httponly' => (bool) $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }

    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}

/**
 * Small, non-sensitive profile summary returned with login and /me so the front-end can greet the user
 * and show the company approval state without extra requests.
 */
function user_profile_summary(PDO $pdo, array $user): array
{
    $summary = ['display_name' => null, 'approval_status' => null];

    if ($user['role'] === 'Student') {
        $stmt = $pdo->prepare('SELECT full_name FROM student_profiles WHERE user_id = :id');
        $stmt->execute(['id' => (int) $user['id']]);
        $name = $stmt->fetchColumn();
        $summary['display_name'] = $name !== false ? (string) $name : null;
    } elseif ($user['role'] === 'Company') {
        $stmt = $pdo->prepare('SELECT company_name, approval_status FROM company_profiles WHERE user_id = :id');
        $stmt->execute(['id' => (int) $user['id']]);
        $row = $stmt->fetch();
        if ($row) {
            $summary['display_name'] = (string) $row['company_name'];
            $summary['approval_status'] = (string) $row['approval_status'];
        }
    }

    return $summary;
}
