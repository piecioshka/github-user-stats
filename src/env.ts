/**
 * Loads variables from a dotenv file (default: `.env` in the current working
 * directory) into `process.env`. Variables already present in the environment
 * take precedence, and a missing file is not an error - the file is just an
 * optional convenience for storing GITHUB_TOKEN. Any other failure (a
 * directory, no read permission) is rethrown instead of being swallowed.
 */
export function loadDotEnv(filePath = '.env'): void {
  try {
    process.loadEnvFile(filePath);
  } catch (error) {
    if (!isMissingFile(error)) {
      throw error;
    }
  }
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
