# github-user-stats 🔨

<!-- prettier-ignore-start -->

![cli-available](https://badgen.net/static/cli/available/?icon=terminal)
[![node version](https://img.shields.io/node/v/github-user-stats.svg)](https://www.npmjs.com/package/github-user-stats)
[![npm version](https://badge.fury.io/js/github-user-stats.svg)](https://badge.fury.io/js/github-user-stats)
[![downloads count](https://img.shields.io/npm/dt/github-user-stats.svg)](https://www.npmjs.com/package/github-user-stats)
[![size](https://packagephobia.com/badge?p=github-user-stats)](https://packagephobia.com/result?p=github-user-stats)
[![license](https://img.shields.io/npm/l/github-user-stats.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/github-user-stats/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/github-user-stats/actions/workflows/ci.yml)
![typescript](https://img.shields.io/badge/built%20with-TypeScript-3178c6.svg)

<!-- prettier-ignore-end -->

🔨 CLI to inspect a GitHub user's profile: repositories, stars, languages, and recent activity.

> Give a ⭐️ if this project helped you!

## Preview 🎉

[![github-user-stats demo](docs/demo-poster.png)](docs/demo.gif)

## Why this exists

GitHub shows a person's numbers in many places: followers on the profile, stars on each repository, languages in a chart you have to hover, contributions in a calendar. Getting one honest picture of a user means opening a dozen tabs and adding things up by hand.

`github-user-stats` is the user-level counterpart of [github-repo-stats](https://github.com/piecioshka/github-repo-stats): one command, one screen.

## Features

- 📸 Profile snapshot: name, bio, company, location, followers, account age
- 📦 Owned repository totals: repositories, stars, and forks _(forks of other people's work are left out)_
- 🌍 Languages: what the user actually writes, ranked
- 🏆 Top repositories: the most starred ones at a glance
- ⚡ Recent activity: pull requests, issues, commits, and reviews from the last 30 days _(or any window up to 364 days with `--days`)_
- 🔥 Streak and contribution calendar: days in a row with public contributions and a week-by-week grid in the terminal _(with a token)_
- 📂 Active repositories: where the user contributed most in the window _(with a token)_
- 🧾 `--json` output _(the same data as the report, ready for `jq` and scripts, with a `schemaVersion` to check against)_
- 🔓 Works anonymously _(a token raises the rate limit and makes recent activity match the profile graph)_
- 🏢 GitHub Enterprise via `GITHUB_API_URL`
- 💾 Disk cache, so a rerun costs no API requests _(entries live 12 hours; with a token, recent activity refreshes every hour)_

## Usage

```bash
npx github-user-stats <login>
```

Options:

| Option | Effect |
| --- | --- |
| `--json` | Print the snapshot as JSON instead of the report |
| `--no-color` | Plain text without terminal styling _(color is also off when the output is not a terminal)_ |
| `--no-cache` | Skip the disk cache for this run |
| `--days <n>` | Recent activity window in days _(default 30, at most 364)_ |
| `-v`, `--version` | Print the version |
| `-h`, `--help` | Print the usage |

The login can also be given as `@octocat` or `https://github.com/octocat`.

Examples:

```bash
npx github-user-stats octocat
npx github-user-stats octocat --json
npx github-user-stats octocat --days 7
npx github-user-stats octocat --no-color --no-cache
npx github-user-stats --version
```

Development setup, environment variables, and project layout are described in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
