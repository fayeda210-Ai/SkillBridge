<?php
declare(strict_types=1);

/** Reads a JSON request body. An empty body becomes an empty array. */
function read_json_input(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if ($contentType !== '' && stripos($contentType, 'application/json') === false) {
        json_error('Content-Type must be application/json', [], 415);
    }

    // JSON APIs do not need large request bodies. Read at most 1 MiB + 1 byte
    // so an oversized request is rejected without loading it fully into memory.
    $maxBytes = 1024 * 1024;
    $rawBody = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($rawBody !== false && strlen($rawBody) > $maxBytes) {
        json_error('Request body is too large', [], 413);
    }
    if ($rawBody === false || trim($rawBody) === '') {
        return [];
    }

    try {
        $decoded = json_decode($rawBody, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        json_error('Invalid JSON body', ['body' => 'The request body is not valid JSON.'], 400);
    }

    if (!is_array($decoded)) {
        json_error('Invalid JSON body', ['body' => 'A JSON object is expected.'], 400);
    }

    return $decoded;
}

/**
 * Validates fields using a small rule set suitable for this MVP.
 * Example: ['email' => ['required' => true, 'type' => 'email']]
 * Supported types: string, email, integer, numeric, boolean, enum.
 */
function validate_payload(array $input, array $rules): array
{
    $errors = [];

    foreach ($rules as $field => $rule) {
        $value = $input[$field] ?? null;
        $required = (bool) ($rule['required'] ?? false);
        $type = (string) ($rule['type'] ?? 'string');

        if ($value === null || (is_string($value) && trim($value) === '')) {
            if ($required) {
                $errors[$field] = 'This field is required.';
            }
            continue;
        }

        $valid = true;
        switch ($type) {
            case 'string':
                $valid = is_string($value);
                break;
            case 'email':
                $valid = is_string($value) && filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
                break;
            case 'integer':
                $valid = filter_var($value, FILTER_VALIDATE_INT) !== false;
                break;
            case 'numeric':
                $valid = is_numeric($value);
                break;
            case 'boolean':
                $valid = is_bool($value) || in_array($value, [0, 1, '0', '1'], true);
                break;
            case 'enum':
                $allowed = $rule['values'] ?? [];
                $valid = is_array($allowed) && in_array($value, $allowed, true);
                break;
            default:
                throw new InvalidArgumentException('Unsupported validation type: ' . $type);
        }

        if (!$valid) {
            $errors[$field] = 'Invalid value.';
            continue;
        }

        if (is_string($value)) {
            $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
            if (isset($rule['min']) && $length < (int) $rule['min']) {
                $errors[$field] = 'Must contain at least ' . (int) $rule['min'] . ' characters.';
            }
            if (isset($rule['max']) && $length > (int) $rule['max']) {
                $errors[$field] = 'Must not exceed ' . (int) $rule['max'] . ' characters.';
            }
        }

        if (is_numeric($value)) {
            if (isset($rule['min_value']) && (float) $value < (float) $rule['min_value']) {
                $errors[$field] = 'Value is below the allowed minimum.';
            }
            if (isset($rule['max_value']) && (float) $value > (float) $rule['max_value']) {
                $errors[$field] = 'Value exceeds the allowed maximum.';
            }
        }
    }

    return $errors;
}

function positive_int_or_null(mixed $value): ?int
{
    $integer = filter_var($value, FILTER_VALIDATE_INT);
    return ($integer !== false && $integer > 0) ? $integer : null;
}

/** Accept only absolute HTTP(S) URLs; reject javascript:, data: and other schemes. */
function is_http_url(mixed $value): bool
{
    if (!is_string($value) || filter_var($value, FILTER_VALIDATE_URL) === false) {
        return false;
    }

    $parts = parse_url($value);
    if (!is_array($parts)) {
        return false;
    }

    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    return in_array($scheme, ['http', 'https'], true)
        && isset($parts['host'])
        && !isset($parts['user'])
        && !isset($parts['pass']);
}
