# Design: RepoGhost

## Architecture

```
            +-------------------+
 browser -> | app.js            |-- github.js --> GitHub REST API (4 calls, cached)
            |  parse ?repo=     |
            |  render meters    |-- vitals.js (pure) --> { scores, state, log }
            +---------+---------+
                      |
                   ghost.js (SVG ghost, opacity = f(spirit))

 Kiro SessionStart hook -> tools/ghost-local.js -- git CLI --> metrics
                                                \-- vitals.js (same core)
```

## Metrics (input to the core)

| Field           | Web source                                      | Local source                        |
|-----------------|-------------------------------------------------|-------------------------------------|
| pushedDaysAgo   | `repo.pushed_at`                                | `git log -1 --format=%ct`           |
| commits30d      | `/commits?since=` (max 100)                     | `git rev-list --count --since`      |
| ciRuns          | `/actions/runs?per_page=10` conclusions         | none                                |
| openIssues      | `repo.open_issues_count` (issues + PRs)         | 0                                   |
| staleSample     | `/issues?state=open&sort=updated&direction=asc` | none                                |
| todoCount       | not available                                   | `git grep -c -E "TODO|FIXME"`       |
| archived        | `repo.archived`                                 | false                               |

`staleSample = { sampled, stale }`: of the up to 100 least recently updated open
issues/PRs, how many were not updated for 90 days.

## Scoring (src/vitals.js)

```
satiety = clamp(60 * exp(-pushedDaysAgo / 10) + 40 * min(commits30d, 30) / 30)
mood    = no decided runs ? 60 : 50 * latestOk + 50 * okRate
          (only success / failure / timed_out / startup_failure count as decided)
health  = clamp(100 - 60 * staleRatio - 20 * min(openIssues, 200) / 200
                    - 20 * min(todoCount, 50) / 50)
spirit  = round(0.4 * satiety + 0.3 * mood + 0.3 * health)
state   = departed if archived or pushedDaysAgo > 365, else thresholds on spirit
```

All terms are monotonic in the direction stated in Requirement 2, which is what the
property tests check.

## Haunting log
`vitals.log` is an array of `{ level: "ok" | "warn" | "bad", metric, text }`. Rules:
- pushedDaysAgo > 14 -> warn, > 60 -> bad: "No push for N days. Feed me a commit."
- latest CI run failed -> bad: "Latest CI run failed. Fix the build to calm me."
- staleRatio >= 0.3 -> warn/bad: "N issues/PRs untouched for 90+ days. Triage or close them."
- todoCount > 20 -> warn.
- archived -> bad: "This repository is archived. Its ghost has moved on."
- no problems -> ok: "I am well fed and happy."

## Ghost rendering (src/ghost.js)
- SVG body path, two eyes, mouth; face variant per state.
- `opacity = 0.12 + 0.88 * spirit / 100` (departed uses 0.12 and a tombstone).
- CSS classes `ghost--<state>` drive float speed, wobble and glow.

## Error handling
- Invalid input: validated by `parseRepo` before any network call.
- 404: "No repository haunts this address."
- 403/429 with `x-ratelimit-remaining: 0`: rate-limit message with reset time.
- Actions endpoint failing (disabled Actions) is treated as "no CI runs", not an error.

## Testing strategy
- Unit tests for `parseRepo`, state thresholds and log rules.
- Property tests (fast-check, 200 runs each) for: score bounds, satiety and mood
  monotonicity, spirit monotonic in each sub-score, departed rule, determinism and
  no input mutation, opacity bounds.
