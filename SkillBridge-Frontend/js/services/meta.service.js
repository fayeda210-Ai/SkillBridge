import { api } from '../core/api.js';

let metaPromise = null;
let skillsPromise = null;

export const metaService = {
  /** Canonical job types / statuses / locations straight from the backend (never hard-coded here). */
  get(force = false) {
    if (!metaPromise || force) metaPromise = api.get('meta.php').catch((e) => { metaPromise = null; throw e; });
    return metaPromise;
  },
  async skills(force = false) {
    if (!skillsPromise || force) skillsPromise = api.get('skills/index.php').then((d) => d.skills).catch((e) => { skillsPromise = null; throw e; });
    return skillsPromise;
  },
};
