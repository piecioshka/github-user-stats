import { afterEach, describe, expect, it, vi } from 'vitest';

import { getContributions, graphqlUrl } from './contributions.js';
import { fakeClient } from '../testing/fixtures.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('graphqlUrl', () => {
  it('uses api.github.com/graphql by default', () => {
    vi.stubEnv('GITHUB_API_URL', '');
    expect(graphqlUrl()).toBe('https://api.github.com/graphql');
  });

  it('maps a GitHub Enterprise REST base to its GraphQL endpoint', () => {
    vi.stubEnv('GITHUB_API_URL', 'https://ghe.example.com/api/v3');
    expect(graphqlUrl()).toBe('https://ghe.example.com/api/graphql');
  });
});

describe('getContributions', () => {
  const from = new Date('2026-11-01T00:00:00Z');
  const to = new Date('2026-12-01T00:00:00Z');

  it('rejects a response without the contributions collection', async () => {
    vi.stubEnv('GITHUB_API_URL', '');
    const client = fakeClient({
      [`POST ${graphqlUrl()}`]: { data: { user: null } },
    });
    await expect(getContributions(client, 'ghost', from, to)).rejects.toThrow(
      'Unexpected GitHub API response for https://api.github.com/graphql',
    );
  });
});
