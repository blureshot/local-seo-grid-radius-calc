"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../grid.js");

const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b} (±${eps})`);
const NYC = { lat: 40.7128, lng: -74.006 };

test("haversine: known distance London to Paris", () => {
  near(G.haversine(51.5074, -0.1278, 48.8566, 2.3522), 343.5, 1);
});

test("haversine: zero and symmetric", () => {
  assert.equal(G.haversine(10, 20, 10, 20), 0);
  near(G.haversine(1, 2, 3, 4), G.haversine(3, 4, 1, 2), 1e-12);
});

test("one degree of latitude is about 111.2 km", () => {
  near(G.haversine(0, 0, 1, 0), 111.195, 0.01);
});

test("destination and haversine agree", () => {
  const p = G.destination(NYC.lat, NYC.lng, 37, 12.5);
  near(G.haversine(NYC.lat, NYC.lng, p.lat, p.lng), 12.5, 1e-6);
  near(G.bearing(NYC.lat, NYC.lng, p.lat, p.lng), 37, 1e-6);
});

test("bearing: east and south", () => {
  near(G.bearing(0, 0, 0, 1), 90, 1e-9);
  near(G.bearing(10, 5, 9, 5), 180, 1e-9);
});

test("3x3 grid: 9 points, center in the middle, edge points at the radius", () => {
  const g = G.generate({ ...NYC, radius: 5, unit: "km", size: 3 });
  assert.equal(g.ok, true);
  assert.equal(g.points.length, 9);
  const c = g.points.find((p) => p.center);
  assert.equal(c.id, "B2");
  near(c.lat, NYC.lat, 1e-12);
  near(c.lng, NYC.lng, 1e-12);
  near(g.points.find((p) => p.id === "A2").distanceKm, 5, 1e-6);
  near(g.points.find((p) => p.id === "B1").distanceKm, 5, 0.001);
});

test("spacing between neighbors equals 2r / (n - 1)", () => {
  const g = G.generate({ ...NYC, radius: 3, unit: "mi", size: 7 });
  near(g.step, 1, 1e-12);
  near(g.stepKm, G.KM_PER_MI, 1e-12);
  const byId = Object.fromEntries(g.points.map((p) => [p.id, p]));
  near(G.haversine(byId.D3.lat, byId.D3.lng, byId.D4.lat, byId.D4.lng), G.KM_PER_MI, 0.0005);
  near(G.haversine(byId.C4.lat, byId.C4.lng, byId.D4.lat, byId.D4.lng), G.KM_PER_MI, 1e-6);
});

test("11x11 grid has 121 points, rows run north to south, columns west to east", () => {
  const g = G.generate({ ...NYC, radius: 10, unit: "km", size: 11 });
  assert.equal(g.points.length, 121);
  assert.ok(g.points[0].lat > g.points[120].lat);
  assert.ok(g.points[0].lng < g.points[10].lng);
  assert.equal(g.points[0].id, "A1");
  assert.equal(g.points[120].id, "K11");
});

test("circle shape drops corners outside the radius", () => {
  const sq = G.generate({ ...NYC, radius: 5, size: 5 });
  const ci = G.generate({ ...NYC, radius: 5, size: 5, shape: "circle" });
  assert.equal(sq.points.length, 25);
  assert.ok(ci.points.length < 25);
  assert.ok(ci.points.every((p) => p.distanceKm <= 5 + 1e-6));
  assert.ok(!ci.points.some((p) => p.id === "A1"));
  assert.ok(ci.points.some((p) => p.id === "A3"));
});

test("miles and kilometers give the same grid", () => {
  const a = G.generate({ ...NYC, radius: 1, unit: "mi", size: 3 });
  const b = G.generate({ ...NYC, radius: G.KM_PER_MI, unit: "km", size: 3 });
  a.points.forEach((p, i) => { near(p.lat, b.points[i].lat, 1e-12); near(p.lng, b.points[i].lng, 1e-12); });
});

test("grid across the antimeridian wraps longitude", () => {
  const g = G.generate({ lat: -17.7, lng: 179.99, radius: 5, size: 3 });
  assert.ok(g.points.every((p) => p.lng >= -180 && p.lng <= 180));
  assert.ok(g.points.find((p) => p.id === "B3").lng < 0);
  near(g.points.find((p) => p.id === "B3").distanceKm, 5, 0.001);
});

test("validation errors", () => {
  assert.equal(G.generate({ lat: 95, lng: 0, radius: 1, size: 3 }).ok, false);
  assert.equal(G.generate({ lat: 0, lng: 0, radius: 0, size: 3 }).ok, false);
  assert.equal(G.generate({ lat: 0, lng: 0, radius: 1, size: 1 }).ok, false);
  assert.equal(G.generate({ lat: 0, lng: 0, radius: 1, size: 3.5 }).ok, false);
  const polar = G.generate({ lat: 84.9, lng: 0, radius: 50, size: 3 });
  assert.equal(polar.ok, false);
  assert.match(polar.errors[0], /85 degrees/);
});

test("parse coordinates from text and Google Maps URLs", () => {
  assert.deepEqual(G.parseLatLng("40.7128, -74.0060"), { lat: 40.7128, lng: -74.006 });
  assert.deepEqual(G.parseLatLng("40.7128 -74.0060"), { lat: 40.7128, lng: -74.006 });
  assert.deepEqual(G.parseLatLng("https://www.google.com/maps/place/X/@34.0522,-118.2437,13z"), { lat: 34.0522, lng: -118.2437 });
  assert.deepEqual(G.parseLatLng("https://maps.google.com/?q=51.5,-0.12"), { lat: 51.5, lng: -0.12 });
  assert.equal(G.parseLatLng("New York"), null);
  assert.equal(G.parseLatLng("120, 10"), null);
});

test("row labels go past Z", () => {
  assert.equal(G.rowLabel(0), "A");
  assert.equal(G.rowLabel(25), "Z");
  assert.equal(G.rowLabel(26), "AA");
});

test("CSV export: header, one line per point, 6 decimals", () => {
  const g = G.generate({ ...NYC, radius: 5, size: 3 });
  const lines = G.toCSV(g).trim().split("\r\n");
  assert.equal(lines[0], "id,row,col,lat,lng,distance_km,distance_mi,bearing_deg,center");
  assert.equal(lines.length, 10);
  assert.equal(lines[5], "B2,2,2,40.712800,-74.006000,0,0,0,1");
});

test("GeoJSON export: FeatureCollection with [lng, lat] points", () => {
  const g = G.generate({ ...NYC, radius: 5, size: 3 });
  const fc = G.toGeoJSON(g);
  assert.equal(fc.type, "FeatureCollection");
  assert.equal(fc.features.length, 9);
  const c = fc.features[4];
  assert.equal(c.geometry.type, "Point");
  assert.deepEqual(c.geometry.coordinates, [-74.006, 40.7128]);
  assert.equal(c.properties.id, "B2");
  assert.equal(c.properties.center, true);
  JSON.parse(JSON.stringify(fc));
});

test("coverage area", () => {
  near(G.coverageKm2(G.generate({ ...NYC, radius: 5, size: 3 })), 100, 1e-9);
  near(G.coverageKm2(G.generate({ ...NYC, radius: 5, size: 3, shape: "circle" })), Math.PI * 25, 1e-9);
});
