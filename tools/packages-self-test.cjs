#!/usr/bin/env node
// Self-test for this app's packages -- OKF-TOGAF#284, on davidfacer.com's pattern (its
// scripts/packages-self-test.js).
//
// Offline, from package.json and package-lock.json, it checks that every package npm's audit flagged
// high or critical on 2026-12-17 sits at or past the version that closes its advisories. Each is a
// build tool; none is in what visitors receive. It also checks that React, which is, stays on the
// major version it was chosen at.
//
// It checks versions, not npm's live advisory list, so it never stops a build because an advisory was
// published overnight.
//
// HOW IT CAN BE CROSSED (RULE-10, declared): it runs before `npm run build` alone, so building with
// Vite directly skips it; a package it doesn't name is not checked; whoever edits this file decides.
// Usage: node tools/packages-self-test.cjs   (exit 1 on a failing case)
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(path.join(root, p), "utf8")); } catch { return null; } };
let bad = 0;
const ok = (c, what, shown) => { console.log("  " + (c ? "PASS" : "FAIL") + "  " + what + (shown === undefined ? "" : "   " + shown)); if (!c) bad = 1; };

const parse = (v) => (String(v || "").match(/^(\d+)\.(\d+)\.(\d+)$/) || []).slice(1).map(Number);
const atLeast = (v, floor) => {
  const x = parse(v), y = parse(floor);
  if (x.length !== 3) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return true;
};

console.log("SELF-TEST -- the complexity assessment's packages (OKF-TOGAF#284).\n");
const pkg = readJson("package.json") || {};
const packages = (readJson("package-lock.json") || {}).packages || {};
ok(Object.keys(packages).length > 0, "the lock file is read");
const copies = (name) => Object.entries(packages)
  .filter(([k]) => k === "node_modules/" + name || k.endsWith("/node_modules/" + name))
  .map(([, v]) => v.version);

// The builder itself must be there; the rest are its own packages, checked wherever a copy is installed.
ok(copies("vite").length > 0, "Vite, the builder, is in the lock file");
// Vite's critical weakness is in its 8.1, 8.2 and 8.3 lines, each with its own fix, so the floor is the newest.
const FLOORS = [
  ["vite", "8.3.7"],
  ["cross-spawn", "7.1.1"],
  ["brace-expansion", "5.0.12"],
  ["browserslist", "4.28.7"],
  ["nanoid", "3.3.18"],
  ["postcss", "8.5.23"],
  ["source-map-js", "1.2.2"],
  ["zod", "4.6.6"],
];
for (const [name, floor] of FLOORS) {
  const at = copies(name);
  ok(at.every((v) => atLeast(v, floor)), "every " + name + ", where present, at " + floor + " or later", at.join(" ") || "absent");
}

// What visitors receive
for (const [name, major] of [["react", 19], ["react-dom", 19]]) {
  const at = copies(name);
  ok(at.length === 1 && parse(at[0])[0] === major, name + " is kept at " + major, at.join(" ") || "absent");
}

ok(/(^|&&\s*)node tools\/packages-self-test\.cjs(\s*&&|$)/.test((pkg.scripts || {}).prebuild || ""), "this test runs before every build");

console.log(bad ? "\nSELF-TEST FAILED." : "\nSelf-test passed.");
process.exit(bad);
