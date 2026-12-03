# RepoGhost 👻

**The 1996 virtual pet, resurrected as a ghost that lives off your repository's health.**
Kiroween 2026 · Category: **Resurrection**

Type any public GitHub repository and summon its ghost. Commits feed it, green CI calms
it, and a rotting issue backlog makes it sick. Neglect a project for a year, or archive
it, and the ghost departs, leaving a tombstone.

- Live demo: https://zhangluhu.github.io/repoghost/
- Examples: [facebook/react](https://zhangluhu.github.io/repoghost/?repo=facebook/react),
  [request/request](https://zhangluhu.github.io/repoghost/?repo=request/request)

## Why
Repository health is invisible until it hurts: the last commit was months ago, CI has
been red for weeks, and hundreds of issues have gone silent. RepoGhost turns those
signals into a pet you do not want to let die, and every complaint says exactly what to
fix. It also helps you decide in seconds whether a dependency is still alive.

## How the ghost decides
| Vital   | Source                                                               |
|---------|----------------------------------------------------------------------|
| Satiety | Days since last push, commits in the last 30 days                    |
| Mood    | Last 10 GitHub Actions runs on the default branch (latest counts double) |
| Health  | Share of open issues/PRs untouched for 90+ days, backlog size, TODOs |
| Spirit  | 40% satiety + 30% mood + 30% health; drives the ghost's opacity      |

States: thriving, content, restless, sick, fading, departed. Exact formulas are in
[`.kiro/specs/repoghost/design.md`](.kiro/specs/repoghost/design.md).

The device buttons are shortcuts to the fix: **Feed** opens commits, **Heal** opens the
oldest untouched issues, **Calm** opens CI runs.

## Local ghost inside Kiro
`tools/ghost-local.js` computes the ghost for your local git repo with the same scoring
core. The `SessionStart` hook in `.kiro/hooks/repoghost-greeting.json` runs it, so every
Kiro session starts with the agent knowing how your repository feels.

```
node tools/ghost-local.js
```

## Run and test
No build step. Open `index.html` through any static server, for example
`npx http-server .`, then visit the printed address.

```
npm install
npm test      # unit tests + fast-check property-based tests
```

## How Kiro was used
- **Specs:** `.kiro/specs/repoghost/` holds EARS-style requirements, the design with
  exact scoring formulas, and the task list Kiro implemented in order.
- **Steering:** `.kiro/steering/` sets the product principles (every reaction must be
  explained by a real metric), tech rules (pure core, ES2017, no backend) and structure.
- **Hooks:** one hook runs the test suite whenever the scoring core or a test is saved;
  another summons the local ghost at session start. The second is also a product feature
  users can copy into their own repositories.
- **Property-based testing:** fast-check checks the spec's promises directly, for
  example "satiety never rises as days since the last push grow" and "fixing a failing
  CI run never lowers mood", 200 random cases each.

## Project layout
See [`.kiro/steering/structure.md`](.kiro/steering/structure.md).

## License
MIT
