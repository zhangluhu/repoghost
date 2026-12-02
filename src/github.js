/* GitHub REST client for RepoGhost. Max 4 requests per lookup, 10-minute localStorage cache. */
(function (root) {
  "use strict";

  var API = "https://api.github.com";
  var CACHE_MS = 10 * 60 * 1000;
  var DAY = 24 * 60 * 60 * 1000;

  function GhostError(kind, message) {
    var e = new Error(message);
    e.kind = kind;
    return e;
  }

  var TOKEN_KEY = "repoghost:token";

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }

  /** Optional personal token, kept only in this browser, sent only to api.github.com. */
  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token.trim());
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* storage disabled */ }
  }

  async function getJson(path) {
    var res;
    var headers = { Accept: "application/vnd.github+json" };
    var token = getToken();
    if (token) headers.Authorization = "Bearer " + token;
    try {
      res = await fetch(API + path, { headers: headers });
    } catch (e) {
      throw GhostError("network", "The spirits cannot reach GitHub. Check your connection.");
    }
    if (res.ok) return res.json();
    if ((res.status === 403 || res.status === 429) && res.headers.get("x-ratelimit-remaining") === "0") {
      var reset = Number(res.headers.get("x-ratelimit-reset")) * 1000;
      var when = reset ? new Date(reset).toLocaleTimeString() : "later";
      throw GhostError("ratelimit", "GitHub's rate limit has bound the spirits. Try again after " + when + ".");
    }
    if (res.status === 401) throw GhostError("auth", "GitHub rejected the saved token. Remove or replace it.");
    if (res.status === 404) throw GhostError("notfound", "No repository haunts this address.");
    throw GhostError("http", "GitHub answered with status " + res.status + ".");
  }

  async function optionalJson(path, fallback) {
    try {
      return await getJson(path);
    } catch (e) {
      if (e.kind === "ratelimit" || e.kind === "network" || e.kind === "auth") throw e;
      return fallback; // e.g. Actions disabled, empty repo
    }
  }

  function readCache(key, now) {
    try {
      var hit = JSON.parse(localStorage.getItem(key) || "null");
      return hit && now - hit.at < CACHE_MS ? hit.data : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key, data, now) {
    try {
      localStorage.setItem(key, JSON.stringify({ at: now, data: data }));
    } catch (e) { /* storage full or disabled: caching is best effort */ }
  }

  /** Returns { repo: {...display info}, metrics: {...core input} } */
  async function fetchRepoMetrics(fullName) {
    var now = Date.now();
    var key = "repoghost:" + fullName.toLowerCase();
    var cached = readCache(key, now);
    if (cached) return cached;

    var repo = await getJson("/repos/" + fullName);
    var since = new Date(now - 30 * DAY).toISOString();
    var results = await Promise.all([
      optionalJson("/repos/" + fullName + "/commits?per_page=100&since=" + encodeURIComponent(since), []),
      optionalJson("/repos/" + fullName + "/actions/runs?per_page=10&branch=" + encodeURIComponent(repo.default_branch || ""), { workflow_runs: [] }),
      optionalJson("/repos/" + fullName + "/issues?state=open&sort=updated&direction=asc&per_page=100", [])
    ]);
    var commits = Array.isArray(results[0]) ? results[0] : [];
    var runs = (results[1] && results[1].workflow_runs) || [];
    var issues = Array.isArray(results[2]) ? results[2] : [];
    var staleCutoff = now - RepoGhostVitals.STALE_DAYS * DAY;

    var data = {
      repo: {
        fullName: repo.full_name,
        url: repo.html_url,
        description: repo.description || "",
        stars: repo.stargazers_count,
        pushedAt: repo.pushed_at,
        archived: !!repo.archived
      },
      metrics: {
        pushedDaysAgo: repo.pushed_at ? Math.max(0, (now - Date.parse(repo.pushed_at)) / DAY) : Infinity,
        commits30d: commits.length,
        ciRuns: runs.map(function (r) { return { conclusion: r.conclusion }; }),
        openIssues: repo.open_issues_count || 0,
        staleSample: {
          sampled: issues.length,
          stale: issues.filter(function (i) { return Date.parse(i.updated_at) < staleCutoff; }).length
        },
        todoCount: 0,
        archived: !!repo.archived
      }
    };
    writeCache(key, data, now);
    return data;
  }

  root.RepoGhostGitHub = { fetchRepoMetrics: fetchRepoMetrics, getToken: getToken, setToken: setToken };
})(self);
