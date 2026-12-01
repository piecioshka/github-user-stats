import { describe, expect, it } from 'vitest';

import type { ProfileSnapshot } from '../snapshot/collect.js';
import { buildJsonPayload, JSON_SCHEMA_VERSION } from './json.js';

describe('buildJsonPayload', () => {
  it('keeps the snapshot fields and adds the schema version', () => {
    const snapshot: ProfileSnapshot = {
      profile: {
        login: 'octocat',
        name: null,
        bio: null,
        company: null,
        location: null,
        blog: null,
        htmlUrl: 'https://github.com/octocat',
        createdAt: '2011-01-25T18:44:36Z',
        followers: 1,
        following: 2,
        publicRepos: 3,
        publicGists: 4,
      },
      accountAge: '15 years',
      repositories: {
        owned: 0,
        stars: 0,
        forks: 0,
        archived: 0,
        forkedRepositories: 0,
      },
      languages: [],
      topRepositories: [],
      recentActivity: null,
      recentActivityError: 'boom',
    };
    expect(buildJsonPayload(snapshot)).toEqual({
      schemaVersion: JSON_SCHEMA_VERSION,
      ...snapshot,
    });
  });

  it('pins the JSON shape', () => {
    const payload = buildJsonPayload({
      profile: {
        login: 'octocat',
        name: null,
        bio: null,
        company: null,
        location: null,
        blog: null,
        htmlUrl: 'https://github.com/octocat',
        createdAt: '2011-01-25T18:44:36Z',
        followers: 1,
        following: 2,
        publicRepos: 3,
        publicGists: 4,
      },
      accountAge: '15 years',
      repositories: {
        owned: 0,
        stars: 0,
        forks: 0,
        archived: 0,
        forkedRepositories: 0,
      },
      languages: [],
      topRepositories: [],
      recentActivity: null,
      recentActivityError: 'boom',
    });
    expect(Object.keys(payload).sort()).toEqual([
      'accountAge',
      'languages',
      'profile',
      'recentActivity',
      'recentActivityError',
      'repositories',
      'schemaVersion',
      'topRepositories',
    ]);
    expect(payload.schemaVersion).toBe(1);
    expect(Object.keys(payload.profile).sort()).toEqual([
      'bio',
      'blog',
      'company',
      'createdAt',
      'followers',
      'following',
      'htmlUrl',
      'location',
      'login',
      'name',
      'publicGists',
      'publicRepos',
    ]);
    expect(Object.keys(payload.repositories).sort()).toEqual([
      'archived',
      'forkedRepositories',
      'forks',
      'owned',
      'stars',
    ]);
  });
});
