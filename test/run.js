/* Minimal test runner: node test/run.js */
"use strict";

var tests = [];
global.test = function (name, fn) { tests.push({ name: name, fn: fn }); };

require("./vitals.unit.test.js");
require("./vitals.property.test.js");

var failed = 0;
tests.forEach(function (t) {
  try {
    t.fn();
    console.log("  ok   " + t.name);
  } catch (e) {
    failed++;
    console.log("  FAIL " + t.name + "\n" + String((e && e.stack) || e).split("\n").map(function (l) { return "       " + l; }).join("\n"));
  }
});
console.log("\n" + (tests.length - failed) + "/" + tests.length + " passed");
process.exit(failed ? 1 : 0);
