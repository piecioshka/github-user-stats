import type { ProfileSnapshot } from '../snapshot/collect.js';

/** Identity today; the seam where future output renames happen. */
export function buildJsonPayload(snapshot: ProfileSnapshot): ProfileSnapshot {
  return snapshot;
}
