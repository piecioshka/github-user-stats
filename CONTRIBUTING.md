# Contributing

## Setup

```bash
npm install
cp .env.example .env
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` / `GH_TOKEN` | Optional token; raises the rate limit and switches Recent Activity to the GraphQL contribution graph. Read only from the environment, no CLI flag. |
| `GITHUB_API_URL` | API base URL, for GitHub Enterprise e.g. `https://github.mycompany.com/api/v3`. Defaults to `https://api.github.com`. Must use `https://` (plain `http://` only for localhost). |
| `CACHE_TTL_HOURS` | Cache lifetime in hours. Defaults to 12, `0` keeps entries forever. |
| `NO_CACHE` | `true` skips the cache on every run, like `--no-cache`. |
| `XDG_CACHE_HOME` | Cache root; responses live in `$XDG_CACHE_HOME/github-user-stats`, falling back to `~/.cache/github-user-stats`. |

Variables already set in the shell take precedence over `.env`.

## npm scripts

- `npm run build` - compile TypeScript to `dist/`
- `npm start -- <login>` - run the built CLI
- `npm test` - unit and end-to-end tests (Vitest)
- `npm run test:watch` - Vitest in watch mode
- `npm run coverage` - tests with a coverage report in `coverage/`
- `npm run typecheck` - type-check the sources together with the tests (`npm run build` skips the specs)
- `npm run lint` - ESLint
- `npm run format:check` / `npm run format` - Prettier
- `npm run ci` - the same steps as the CI workflow

## Project layout

- `bin/cli.js` - thin entry point calling `dist/index.js`
- `src/api` - HTTP client (throttling, retries, rate limit handling), disk cache, GitHub endpoints
- `src/snapshot` - collects the Profile Snapshot: owned repository totals, languages, account age, recent activity
- `src/render` - terminal report and `--json` output
- `src/cli.e2e.spec.ts` - runs the built CLI against a local fake GitHub server
- `src/testing` - fixtures and a fake HTTP client shared by the specs
- `tsconfig.json` builds `src/` without specs; `tsconfig.test.json` type-checks everything
- `eslint.config.js` - ESLint 10 flat config on top of `eslint-config-piecioshka`

Domain terms are defined in `GLOSSARY.md`.

## JSON output

`--json` prints the Profile Snapshot with a top-level `schemaVersion` (currently `1`, `JSON_SCHEMA_VERSION` in `src/render/json.ts`). Bump it when a field is renamed, removed, or changes meaning; adding a field does not need a bump. `src/render/json.spec.ts` pins the field names, so an accidental change fails the tests.

## How Recent Activity is counted

All counts cover public repositories only, over the last 30 days or the window set with `--days` (at most 364: GraphQL rejects windows longer than a year, and the window runs from midnight to the current hour). The JSON output names the method in `recentActivity.source`.

### With a token: `contributions`

One GraphQL query to `contributionsCollection(from, to)`, the data behind the profile contribution graph. The four `*ContributionsByRepository` lists are summed over repositories with `isPrivate: false`, so a token that can see private repositories does not leak them into the report. Each list stops at 100 repositories. The window ends at the current full hour, so reruns within an hour send the same query and hit the cache.

The same query also asks for the repository name and the `occurredAt` date of up to 100 contributions per repository. They feed the breakdown in `recentActivity.breakdown`: Active Repositories (all four kinds summed per public repository, top 5), the contribution calendar, and the streak. `contributionCalendar` is not used on purpose, because it counts private contributions too and cannot be filtered. A commit contribution stands for one day of commits in one repository (`occurredAt` is that day at 08:00 UTC, `commitCount` its commits); other contributions are dated by their UTC timestamp. A repository active on more than 100 days of a long `--days` window loses its oldest days in the calendar, while the totals stay exact. The current streak ends today, or yesterday when today has no contributions yet. Without a token `breakdown` is `null`.

GraphQL is not available anonymously, hence the fallback below.

### Without a token: `search`

Four Search API queries, each reading `total_count` from a response with `per_page=1`:

- pull requests: `author:<login> is:public type:pr created:>=<since>` (issues search)
- issues: `author:<login> is:public type:issue created:>=<since>` (issues search)
- commits: `author:<login> is:public author-date:>=<since>` (commits search)
- reviews: `reviewed-by:<login> is:public type:pr updated:>=<since>` (issues search)

The reviews count is approximate: it counts pull requests reviewed by the user that were updated in the window.

The commits count can be inflated: the commit search attributes a commit to the account that owns the author email, in any repository. Placeholder identities such as `octocat@nowhere.com` collect hundreds of bot commits from strangers' repositories, which the contribution graph ignores. The report prints a note under the counts in this mode.

## CI and git hooks

`npm run ci` runs format check, typecheck, build, lint, and tests, the same steps as `.github/workflows/ci.yml` (on Node 22 and 24). The end-to-end test builds the project itself, so it needs no separate step.

- `pre-commit` - lint-staged runs Prettier on the staged files only, so commits stay fast
- `pre-push` - runs `npm run ci`, so a push that would fail CI is stopped locally
