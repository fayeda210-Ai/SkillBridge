<?php
declare(strict_types=1);

/**
 * Single source of truth for the fixed vocabularies shared by the API, the database and the front-end.
 * The front-end reads them from GET api/meta.php instead of hard-coding its own copies.
 *
 * job_type is stored as free text (VARCHAR) in the jobs table; these are the only values the API accepts
 * when a job is created or edited (they match the values already used by database.sql).
 */
const SKILLBRIDGE_ROLES = ['Student', 'Company', 'Admin'];
const SKILLBRIDGE_JOB_TYPES = ['Full-time', 'Part-time', 'Internship'];
const SKILLBRIDGE_JOB_STATUSES = ['Published', 'Closed', 'Hidden'];
const SKILLBRIDGE_APPLICATION_STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected'];
const SKILLBRIDGE_COMPANY_APPROVAL_STATUSES = ['Pending', 'Approved', 'Rejected'];
