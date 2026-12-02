/*
 * RepoGhost scoring core. Pure functions only: no DOM, no network, no clock.
 * Shared by the browser app and the Node CLI. ES2017, UMD-style export.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.RepoGhostVitals = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STALE_DAYS = 90;
  var DEPARTED_DAYS = 365;
  var DECIDED = { success: true, failure: false, timed_out: false, startup_failure: false };
  var REPO_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

  function clamp(x) {
    if (!(x > 0)) return 0; // also maps NaN to 0
    if (x > 100) return 100;
    return Math.round(x);
  }

  function num(x, fallback) {
    return typeof x === "number" && isFinite(x) && x >= 0 ? x : fallback;
  }

  /** Normalize "owner/repo", "github.com/owner/repo" or a full URL. Returns null if invalid. */
  function parseRepo(input) {
    if (typeof input !== "string") return null;
    var s = input.trim()
      .replace(/^https?:\/\//i, "")
      .replace(/^(www\.)?github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "");
    var parts = s.split("/");
    if (parts.length < 2) return null;
    var name = parts[0] + "/" + parts[1];
    if (!REPO_RE.test(name) || parts[1] === "." || parts[1] === "..") return null;
    return name;
  }

  function satietyScore(pushedDaysAgo, commits30d) {
    var d = num(pushedDaysAgo, DEPARTED_DAYS * 10);
    var c = Math.min(num(commits30d, 0), 30);
    return clamp(60 * Math.exp(-d / 10) + (40 * c) / 30);
  }

  function decidedRuns(ciRuns) {
    var out = [];
    (Array.isArray(ciRuns) ? ciRuns : []).forEach(function (r) {
      var c = r && r.conclusion;
      if (Object.prototype.hasOwnProperty.call(DECIDED, c)) out.push(DECIDED[c]);
    });
    return out; // index 0 = most recent
  }

  function moodScore(ciRuns) {
    var runs = decidedRuns(ciRuns);
    if (runs.length === 0) return 60;
    var ok = runs.filter(Boolean).length;
    return clamp(50 * (runs[0] ? 1 : 0) + (50 * ok) / runs.length);
  }

  function staleRatio(staleSample) {
    if (!staleSample) return 0;
    var sampled = num(staleSample.sampled, 0);
    var stale = Math.min(num(staleSample.stale, 0), sampled);
    return sampled > 0 ? stale / sampled : 0;
  }

  function healthScore(openIssues, staleSample, todoCount) {
    var open = Math.min(num(openIssues, 0), 200);
    var todos = Math.min(num(todoCount, 0), 50);
    return clamp(100 - 60 * staleRatio(staleSample) - (20 * open) / 200 - (20 * todos) / 50);
  }

  function spiritScore(satiety, mood, health) {
    return clamp(0.4 * satiety + 0.3 * mood + 0.3 * health);
  }

  function stateFor(spirit, archived, pushedDaysAgo) {
    if (archived || num(pushedDaysAgo, Infinity) > DEPARTED_DAYS) return "departed";
    if (spirit >= 80) return "thriving";
    if (spirit >= 60) return "content";
    if (spirit >= 40) return "restless";
    if (spirit >= 20) return "sick";
    return "fading";
  }

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  function buildLog(m, ratio) {
    var log = [];
    var days = Math.floor(num(m.pushedDaysAgo, Infinity));
    if (m.archived) {
      log.push({ level: "bad", metric: "archived", text: "This repository is archived. Its ghost has moved on." });
    }
    if (!isFinite(days)) {
      log.push({ level: "bad", metric: "satiety", text: "I have never been fed a single commit." });
    } else if (days > 60) {
      log.push({ level: "bad", metric: "satiety", text: "No push for " + plural(days, "day") + ". I am starving. Feed me a commit." });
    } else if (days > 14) {
      log.push({ level: "warn", metric: "satiety", text: "No push for " + plural(days, "day") + ". Feed me a commit." });
    }
    var runs = decidedRuns(m.ciRuns);
    if (runs.length === 0) {
      log.push({ level: "warn", metric: "mood", text: "No CI runs found, so I cannot tell if the build works. Add a CI workflow." });
    } else if (!runs[0]) {
      log.push({ level: "bad", metric: "mood", text: "The latest CI run failed. Fix the build to calm me down." });
    } else if (runs.filter(Boolean).length / runs.length < 0.7) {
      log.push({ level: "warn", metric: "mood", text: "CI keeps flickering: only " + runs.filter(Boolean).length + " of the last " + runs.length + " runs passed." });
    }
    if (ratio >= 0.3 && m.staleSample) {
      var stale = Math.min(num(m.staleSample.stale, 0), num(m.staleSample.sampled, 0));
      log.push({
        level: ratio >= 0.6 ? "bad" : "warn",
        metric: "health",
        text: plural(stale, "open issue/PR") + " untouched for " + STALE_DAYS + "+ days. Triage or close them."
      });
    }
    var todos = num(m.todoCount, 0);
    if (todos > 20) {
      log.push({ level: todos > 50 ? "bad" : "warn", metric: "health", text: plural(todos, "TODO/FIXME marker") + " are rattling in the walls. Exorcise a few." });
    }
    if (log.length === 0) {
      log.push({ level: "ok", metric: "spirit", text: "I am well fed and happy. Keep it up." });
    }
    return log;
  }

  /**
   * metrics: { pushedDaysAgo, commits30d, ciRuns: [{conclusion}], openIssues,
   *            staleSample: { sampled, stale }, todoCount, archived }
   */
  function computeVitals(metrics) {
    var m = metrics || {};
    var satiety = satietyScore(m.pushedDaysAgo, m.commits30d);
    var mood = moodScore(m.ciRuns);
    var health = healthScore(m.openIssues, m.staleSample, m.todoCount);
    var spirit = spiritScore(satiety, mood, health);
    var state = stateFor(spirit, !!m.archived, m.pushedDaysAgo);
    if (state === "departed") spirit = Math.min(spirit, 10);
    return {
      satiety: satiety,
      mood: mood,
      health: health,
      spirit: spirit,
      state: state,
      log: buildLog(m, staleRatio(m.staleSample))
    };
  }

  /** Opacity of the ghost body, in [0.12, 1]. */
  function ghostOpacity(spirit, state) {
    if (state === "departed") return 0.12;
    var s = Math.max(0, Math.min(100, num(spirit, 0)));
    return Math.round((0.12 + (0.88 * s) / 100) * 1000) / 1000;
  }

  return {
    STALE_DAYS: STALE_DAYS,
    DEPARTED_DAYS: DEPARTED_DAYS,
    parseRepo: parseRepo,
    satietyScore: satietyScore,
    moodScore: moodScore,
    healthScore: healthScore,
    spiritScore: spiritScore,
    stateFor: stateFor,
    computeVitals: computeVitals,
    ghostOpacity: ghostOpacity
  };
});
