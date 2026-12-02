"use strict";
var assert = require("assert");
var V = require("../src/vitals.js");

test("parseRepo accepts owner/repo and GitHub URLs (Req 1.1)", function () {
  assert.strictEqual(V.parseRepo("facebook/react"), "facebook/react");
  assert.strictEqual(V.parseRepo("  https://github.com/facebook/react/ "), "facebook/react");
  assert.strictEqual(V.parseRepo("github.com/facebook/react.git"), "facebook/react");
  assert.strictEqual(V.parseRepo("https://www.github.com/kiro/x/tree/main?tab=1"), "kiro/x");
});

test("parseRepo rejects invalid input (Req 1.3)", function () {
  ["", "react", "/react", "a b/c", "-bad/repo", "owner/..", null, 42].forEach(function (x) {
    assert.strictEqual(V.parseRepo(x), null, "expected null for " + JSON.stringify(x));
  });
});

test("no CI runs gives neutral mood 60 and a CI warning (Req 2.4)", function () {
  var v = V.computeVitals({ pushedDaysAgo: 1, commits30d: 10, ciRuns: [] });
  assert.strictEqual(v.mood, 60);
  assert.ok(v.log.some(function (l) { return l.metric === "mood" && /No CI/.test(l.text); }));
});

test("in-progress and skipped runs are ignored", function () {
  assert.strictEqual(V.moodScore([{ conclusion: null }, { conclusion: "skipped" }]), 60);
  assert.strictEqual(V.moodScore([{ conclusion: null }, { conclusion: "success" }]), 100);
});

test("state thresholds (Req 2.6)", function () {
  assert.strictEqual(V.stateFor(80, false, 0), "thriving");
  assert.strictEqual(V.stateFor(79, false, 0), "content");
  assert.strictEqual(V.stateFor(60, false, 0), "content");
  assert.strictEqual(V.stateFor(40, false, 0), "restless");
  assert.strictEqual(V.stateFor(20, false, 0), "sick");
  assert.strictEqual(V.stateFor(19, false, 0), "fading");
  assert.strictEqual(V.stateFor(100, false, 366), "departed");
  assert.strictEqual(V.stateFor(100, true, 0), "departed");
});

test("healthy active repo is thriving with an ok log", function () {
  var v = V.computeVitals({
    pushedDaysAgo: 0, commits30d: 40,
    ciRuns: [{ conclusion: "success" }, { conclusion: "success" }],
    openIssues: 5, staleSample: { sampled: 5, stale: 0 }, todoCount: 0
  });
  assert.strictEqual(v.state, "thriving");
  assert.deepStrictEqual(v.log.map(function (l) { return l.level; }), ["ok"]);
});

test("log names concrete problems (Req 3.4)", function () {
  var v = V.computeVitals({
    pushedDaysAgo: 75, commits30d: 0,
    ciRuns: [{ conclusion: "failure" }, { conclusion: "success" }],
    openIssues: 120, staleSample: { sampled: 100, stale: 70 }, todoCount: 30
  });
  var text = v.log.map(function (l) { return l.text; }).join("\n");
  assert.ok(/No push for 75 days/.test(text), text);
  assert.ok(/latest CI run failed/.test(text), text);
  assert.ok(/70 open issue\/PRs untouched/.test(text), text);
  assert.ok(/30 TODO\/FIXME markers/.test(text), text);
});

test("missing metrics do not crash and give bounded scores", function () {
  var v = V.computeVitals(undefined);
  assert.strictEqual(v.state, "departed");
  [v.satiety, v.mood, v.health, v.spirit].forEach(function (s) { assert.ok(s >= 0 && s <= 100); });
});
