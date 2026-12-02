# Tech rules

- Static site, no build step. Plain HTML, CSS and JavaScript loaded with `<script>` tags.
  Deployed to GitHub Pages from the repository root.
- `src/vitals.js` is the pure core. It must:
  - have no DOM, network or clock access (the caller passes `now`);
  - run unchanged in the browser and in Node (UMD-style export);
  - never mutate its input;
  - stay ES2017 (no optional chaining / nullish coalescing) because the local CLI
    must run on old Node versions.
- All scores are integers in [0, 100]. Higher is always better for the ghost.
- Network access lives only in `src/github.js` (GitHub REST API, unauthenticated,
  at most 4 requests per lookup, results cached in localStorage for 10 minutes).
- Rendering lives only in `src/ghost.js`; app wiring in `src/app.js`.
- Tests: Node built-in `assert` plus `fast-check` property-based tests in `test/`.
  Run with `npm test`. Every change to `src/vitals.js` must keep tests green.
- Never put secrets or tokens in the repository.
