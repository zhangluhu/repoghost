#!/usr/bin/env node
/*
 * RepoGhost for the local git repository. Used by the Kiro SessionStart hook.
 * Never fails a session: always exits 0. Runs on old Node versions (ES2017).
 */
"use strict";
var execFileSync = require("child_process").execFileSync;
var path = require("path");
var V = require(path.join(__dirname, "..", "src", "vitals.js"));

var FACES = {
  thriving: "^ ^", content: "o o", restless: "- -", sick: "x x", fading: "O O", departed: "u u"
};

function git(args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch (e) {
    return null;
  }
}

function countTodos() {
  // Only comment markers, so prose that mentions the word does not count.
  var out = git(["grep", "-I", "-c", "-E", "(//|#|/\\*|\\*|<!--)[[:space:]]*(TODO|FIXME)", "--", ".", ":!node_modules"]);
  if (!out) return 0;
  return out.split("\n").reduce(function (sum, line) {
    var n = parseInt(line.slice(line.lastIndexOf(":") + 1), 10);
    return sum + (isNaN(n) ? 0 : n);
  }, 0);
}

function main() {
  if (git(["rev-parse", "--is-inside-work-tree"]) !== "true") {
    console.log("RepoGhost: no git repository here, so no ghost to summon.");
    return;
  }
  var name = path.basename(git(["rev-parse", "--show-toplevel"]) || process.cwd());
  var last = git(["log", "-1", "--format=%ct"]);
  var now = Date.now();
  var metrics = {
    pushedDaysAgo: last ? Math.max(0, (now - Number(last) * 1000) / 86400000) : Infinity,
    commits30d: Number(git(["rev-list", "--count", "--since=30.days", "HEAD"]) || 0),
    ciRuns: [],
    openIssues: 0,
    staleSample: { sampled: 0, stale: 0 },
    todoCount: countTodos(),
    archived: false
  };
  var v = V.computeVitals(metrics);
  var log = v.log.filter(function (l) { return !(l.metric === "mood" && /No CI/.test(l.text)); });
  if (log.length === 0) log = [{ level: "ok", text: "I am well fed and happy. Keep it up." }];

  var lines = [
    "   .-.      RepoGhost of " + name + ": " + v.state.toUpperCase(),
    "  (" + FACES[v.state] + ")     satiety " + v.satiety + " | health " + v.health + " | spirit " + v.spirit,
    "  | O \\     " + metrics.commits30d + " commits in 30 days, " + metrics.todoCount + " TODO/FIXME markers",
    "   \\   \\",
    "    `~~~'"
  ];
  log.forEach(function (l) { lines.push("  [" + l.level + "] " + l.text); });
  console.log(lines.join("\n"));
}

try {
  main();
} catch (e) {
  console.log("RepoGhost: the ghost could not be summoned (" + e.message + ").");
}
process.exit(0);
