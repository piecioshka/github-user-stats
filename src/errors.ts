import { RateLimitError } from './api/http.js';

/** Normalizes an unknown thrown value to a printable message. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const RATE_LIMIT_HINT = ' (set GITHUB_TOKEN to raise the limit)';

/** Describes a failure, hinting at a token when an anonymous run is limited. */
export function describeFailure(
  error: unknown,
  authenticated: boolean,
): string {
  const message = errorMessage(error);
  return error instanceof RateLimitError && !authenticated
    ? `${message}${RATE_LIMIT_HINT}`
    : message;
}
