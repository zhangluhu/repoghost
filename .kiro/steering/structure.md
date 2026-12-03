# Project structure

```
index.html            entry page
styles.css            haunted theme
src/vitals.js         pure scoring core (shared by web + CLI)
src/github.js         GitHub API client + cache
src/ghost.js          SVG ghost rendering + animation
src/app.js            UI wiring, URL ?repo= handling
tools/ghost-local.js  Node CLI: ghost for the local git repo (used by Kiro hook)
test/                 unit + property-based tests
.kiro/specs/          requirements, design, tasks
.kiro/steering/       these rules
.kiro/hooks/          agent hooks
```
