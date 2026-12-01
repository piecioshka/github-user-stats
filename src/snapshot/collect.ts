import { getRepositories, getUser, type UserProfile } from '../api/github.js';
import type { HttpClient } from '../api/http.js';
import { describeAccountAge } from './account-age.js';
import {
  getRecentActivity,
  type RecentActivityResult,
} from './recent-activity.js';
import {
  summarizeRepositories,
  type LanguageShare,
  type OwnedRepository,
  type RepositoryTotals,
} from './repositories.js';

export type ProfileSnapshot = {
  profile: UserProfile;
  accountAge: string;
  repositories: RepositoryTotals;
  languages: LanguageShare[];
  topRepositories: OwnedRepository[];
} & RecentActivityResult;

export interface CollectOptions {
  now: Date;
  authenticated: boolean;
  /** Length of the Recent Activity window. */
  days: number;
}

export async function collectSnapshot(
  client: HttpClient,
  login: string,
  options: CollectOptions,
): Promise<ProfileSnapshot> {
  const profile = await getUser(client, login);
  const listings = await getRepositories(client, login);
  const { totals, languages, topRepositories } =
    summarizeRepositories(listings);
  const activity = await getRecentActivity(
    client,
    login,
    options.now,
    options.authenticated,
    options.days,
  );
  return {
    profile,
    accountAge: describeAccountAge(profile.createdAt, options.now),
    repositories: totals,
    languages,
    topRepositories,
    ...activity,
  };
}
