import type { ProfileSnapshot } from '../snapshot/collect.js';

/**
 * Version of the `--json` shape. Bump it whenever a field is renamed, removed
 * or changes meaning, so scripts can detect output they do not understand.
 * Adding a field does not need a bump.
 */
export const JSON_SCHEMA_VERSION = 1;

export type JsonPayload = { schemaVersion: number } & ProfileSnapshot;

export function buildJsonPayload(snapshot: ProfileSnapshot): JsonPayload {
  return { schemaVersion: JSON_SCHEMA_VERSION, ...snapshot };
}
