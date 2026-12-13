/**
 * Profile completion is computed from the real profile: six items, each worth the same share.
 * Returns { percent, missing: [labels] } so the UI can tell the student what is still empty.
 */
export function profileCompletion(profile) {
  const checks = [
    ['full name', !!profile.full_name?.trim()],
    ['university', !!profile.university?.trim()],
    ['major', !!profile.major?.trim()],
    ['about me', !!profile.bio?.trim()],
    ['at least one skill', (profile.skills || []).length > 0],
    ['CV', !!profile.cv_original_name],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([label]) => label) };
}
