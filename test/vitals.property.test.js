"use strict";
var assert = require("assert");
var fc = require("fast-check");
var V = require("../src/vitals.js");

var RUNS = { numRuns: 200 };
var conclusion = fc.constantFrom("success", "failure", "timed_out", "startup_failure", "cancelled", "skipped", null);
var run = fc.record({ conclusion: conclusion });
var staleSample = fc.nat(100).chain(function (sampled) {
  return fc.record({ sampled: fc.constant(sampled), stale: fc.nat(sampled) });
});
var metrics = fc.record({
  pushedDaysAgo: fc.double({ min: 0, max: 2000, noNaN: true }),
  commits30d: fc.nat(500),
  ciRuns: fc.array(run, { maxLength: 10 }),
  openIssues: fc.nat(5000),
  staleSample: staleSample,
  todoCount: fc.nat(500),
  archived: fc.boolean()
});

function isScore(x) { return Number.isInteger(x) && x >= 0 && x <= 100; }

test("PBT: all scores are integers in [0,100] (Req 2.1)", function () {
  fc.assert(fc.property(metrics, function (m) {
    var v = V.computeVitals(m);
    return isScore(v.satiety) && isScore(v.mood) && isScore(v.health) && isScore(v.spirit);
  }), RUNS);
});

test("PBT: satiety never rises as days since push grow (Req 2.2)", function () {
  fc.assert(fc.property(
    fc.double({ min: 0, max: 2000, noNaN: true }), fc.double({ min: 0, max: 500, noNaN: true }), fc.nat(500),
    function (d, extra, c) { return V.satietyScore(d + extra, c) <= V.satietyScore(d, c); }
  ), RUNS);
});

test("PBT: satiety never drops with more commits (Req 2.2)", function () {
  fc.assert(fc.property(
    fc.double({ min: 0, max: 2000, noNaN: true }), fc.nat(500), fc.nat(500),
    function (d, c, extra) { return V.satietyScore(d, c + extra) >= V.satietyScore(d, c); }
  ), RUNS);
});

test("PBT: turning a failing run green never lowers mood (Req 2.3)", function () {
  fc.assert(fc.property(fc.array(run, { minLength: 1, maxLength: 10 }), fc.nat(9), function (runs, i) {
    var idx = i % runs.length;
    if (["failure", "timed_out", "startup_failure"].indexOf(runs[idx].conclusion) < 0) return true;
    var fixed = runs.slice();
    fixed[idx] = { conclusion: "success" };
    return V.moodScore(fixed) >= V.moodScore(runs);
  }), RUNS);
});

test("PBT: spirit is monotonic in each sub-score", function () {
  var s = fc.integer({ min: 0, max: 100 });
  fc.assert(fc.property(s, s, s, fc.nat(100), function (a, b, c, d) {
    var base = V.spiritScore(a, b, c);
    return V.spiritScore(Math.min(100, a + d), b, c) >= base &&
      V.spiritScore(a, Math.min(100, b + d), c) >= base &&
      V.spiritScore(a, b, Math.min(100, c + d)) >= base;
  }), RUNS);
});

test("PBT: archived or >365 days without push means departed (Req 2.5)", function () {
  fc.assert(fc.property(metrics, function (m) {
    var v = V.computeVitals(m);
    var shouldDepart = m.archived || m.pushedDaysAgo > V.DEPARTED_DAYS;
    return (v.state === "departed") === shouldDepart;
  }), RUNS);
});

test("PBT: deterministic and does not mutate input (Req 2.7)", function () {
  fc.assert(fc.property(metrics, function (m) {
    var before = JSON.stringify(m);
    var a = V.computeVitals(m);
    var b = V.computeVitals(m);
    assert.deepStrictEqual(a, b);
    return JSON.stringify(m) === before;
  }), RUNS);
});

test("PBT: every vitals result has at least one log line with known level (Req 3.4)", function () {
  fc.assert(fc.property(metrics, function (m) {
    var log = V.computeVitals(m).log;
    return log.length > 0 && log.every(function (l) {
      return ["ok", "warn", "bad"].indexOf(l.level) >= 0 && typeof l.text === "string" && l.text.length > 0;
    });
  }), RUNS);
});

test("PBT: ghost opacity is in [0.12,1] and grows with spirit (Req 3.1)", function () {
  fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), fc.nat(100), function (s, d) {
    var a = V.ghostOpacity(s, "content");
    var b = V.ghostOpacity(Math.min(100, s + d), "content");
    return a >= 0.12 && a <= 1 && b >= a;
  }), RUNS);
});

test("PBT: parseRepo output is a fixed point", function () {
  var seg = fc.stringOf(fc.constantFrom("a", "b", "Z", "0", "-", ".", "_", "/", " "), { maxLength: 20 });
  fc.assert(fc.property(seg, function (s) {
    var p = V.parseRepo(s);
    return p === null || V.parseRepo(p) === p;
  }), RUNS);
});
