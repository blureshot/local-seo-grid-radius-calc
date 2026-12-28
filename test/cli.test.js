"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const BIN = path.join(__dirname, "..", "bin", "geo-grid.js");
const run = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: "utf8" });

test("CSV has a header and size x size rows", () => {
  const r = run("40.7128,-74.0060", "--size", "5", "--radius", "2", "--format", "csv");
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split(/\r?\n/);
  assert.equal(lines[0], "id,row,col,lat,lng,distance_km,distance_mi,bearing_deg,center");
  assert.equal(lines.length, 26);
  assert.ok(lines.some((l) => l.startsWith("C3,3,3,40.712800,-74.006000,0,0,0,1")));
});

test("circle shape drops the corners", () => {
  const r = run("40.7128,-74.0060", "--size", "5", "--shape", "circle", "--format", "geojson");
  const j = JSON.parse(r.stdout);
  assert.equal(j.type, "FeatureCollection");
  assert.ok(j.features.length < 25 && j.features.length > 9);
});

test("bad center exits 2", () => {
  assert.equal(run("not a place").status, 2);
  assert.equal(run("95,10").status, 2);
});
