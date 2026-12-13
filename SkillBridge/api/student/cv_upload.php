<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$user = require_role('Student');
require_csrf_token();

if (!isset($_FILES['cv']) || !is_array($_FILES['cv'])) {
    json_error('CV file is required. Use multipart/form-data with field name cv.', [], 422);
}
$file = $_FILES['cv'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    $uploadErrors = [
        UPLOAD_ERR_INI_SIZE => 'The uploaded file exceeds the server upload limit.',
        UPLOAD_ERR_FORM_SIZE => 'The uploaded file exceeds the form upload limit.',
        UPLOAD_ERR_PARTIAL => 'The file was only partially uploaded.',
        UPLOAD_ERR_NO_FILE => 'No file was uploaded.',
        UPLOAD_ERR_NO_TMP_DIR => 'The server temporary directory is missing.',
        UPLOAD_ERR_CANT_WRITE => 'The server could not save the uploaded file.',
        UPLOAD_ERR_EXTENSION => 'A server extension stopped the upload.',
    ];
    json_error($uploadErrors[(int) $file['error']] ?? 'File upload failed.', [], 422);
}

$maxBytes = 5 * 1024 * 1024;
if (!is_uploaded_file((string) $file['tmp_name']) || (int) $file['size'] < 1 || (int) $file['size'] > $maxBytes) {
    json_error('CV must be a valid uploaded file no larger than 5 MB.', [], 422);
}

$originalName = basename(str_replace('\\', '/', (string) $file['name']));
$extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file((string) $file['tmp_name']);
$allowed = [
    'pdf' => ['application/pdf'],
    'doc' => ['application/msword', 'application/x-ole-storage'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
];
if (!isset($allowed[$extension]) || !in_array($mime, $allowed[$extension], true)) {
    json_error('Only valid PDF, DOC or DOCX CV files are accepted.', ['cv' => 'Unsupported file type.'], 422);
}

// A DOCX must be a real Office Open XML package, not an arbitrary ZIP file.
if ($extension === 'docx') {
    if (!class_exists(ZipArchive::class)) {
        json_error('DOCX validation is unavailable on this server. Enable PHP ZipArchive or upload a PDF.', [], 500);
    }
    $zip = new ZipArchive();
    if ($zip->open((string) $file['tmp_name']) !== true || $zip->locateName('[Content_Types].xml') === false || $zip->locateName('word/document.xml') === false) {
        if ($zip->status === ZipArchive::ER_OK) $zip->close();
        json_error('The DOCX file is invalid.', [], 422);
    }
    $zip->close();
}

$storageDirectory = dirname(__DIR__, 2) . '/storage/cvs';
if (!is_dir($storageDirectory) && !mkdir($storageDirectory, 0700, true) && !is_dir($storageDirectory)) {
    json_error('CV storage is unavailable.', [], 500);
}
$storageName = bin2hex(random_bytes(24)) . '.' . $extension;
$destination = $storageDirectory . '/' . $storageName;
if (!move_uploaded_file((string) $file['tmp_name'], $destination)) {
    json_error('Could not store the uploaded CV.', [], 500);
}
@chmod($destination, 0600);

try {
    $pdo = db();
    $find = $pdo->prepare('SELECT cv_storage_name FROM student_profiles WHERE user_id = :id');
    $find->execute(['id' => $user['id']]);
    $oldStorageName = $find->fetchColumn();
    $update = $pdo->prepare('UPDATE student_profiles SET cv_storage_name = :storage, cv_original_name = :original, cv_mime_type = :mime, cv_size_bytes = :size, cv_uploaded_at = NOW() WHERE user_id = :id');
    $update->execute([
        'storage' => $storageName,
        'original' => function_exists('mb_substr') ? mb_substr($originalName, 0, 255) : substr($originalName, 0, 255),
        'mime' => $mime,
        'size' => (int) $file['size'],
        'id' => $user['id'],
    ]);
    if ($oldStorageName && is_string($oldStorageName) && preg_match('/^[a-f0-9]{48}\\.(pdf|doc|docx)$/', $oldStorageName)) {
        $oldPath = $storageDirectory . '/' . $oldStorageName;
        if (is_file($oldPath)) @unlink($oldPath);
    }
} catch (Throwable $exception) {
    if (is_file($destination)) @unlink($destination);
    throw $exception;
}

json_success('CV uploaded successfully', [
    'original_name' => $originalName,
    'mime_type' => $mime,
    'size_bytes' => (int) $file['size'],
    'uploaded_at' => date('c'),
], 201);
