# github-user-stats

A one-screen snapshot of a single GitHub user's public profile, the user-level counterpart of `github-repo-stats`. Long-range activity analysis belongs to `github-user-activity`, not here.

## Language

**User**: A personal GitHub account identified by its login. _Avoid_: Account, profile, owner

**Organization**: A GitHub account that groups **Users** and owns repositories; out of scope and rejected when given instead of a **User**. _Avoid_: Org account, team

**Profile Snapshot**: The set of numbers describing a **User** at the moment of the query. _Avoid_: Profile stats, overview, summary

**Owned Repository**: A non-fork repository whose owner is the **User**, archived ones included; the base for star and fork totals in the **Profile Snapshot**. _Avoid_: Own repo, source repo, user repo

**Recent Activity**: A short count of what a **User** did in public repositories in the last 30 days, shown as part of the **Profile Snapshot**. Counted from the contribution graph with a token, from the Search API without one. _Avoid_: Activity report, contributions, timeline
