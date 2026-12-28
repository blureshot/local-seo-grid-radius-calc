#!/usr/bin/env node
'use strict';
const G = require('../grid.js');

const USAGE = `geo-grid: evenly spaced grid of coordinates around a center point

Usage:
  geo-grid <lat,lng | Google Maps URL> [--radius 5] [--unit km|mi] [--size 7] [--shape square|circle]
           [--format text|csv|geojson]

  --radius   distance from the center to the outer row and column (default 5)
  --size     points per side, 2 to 25 (default 7)
  --shape    circle keeps only points within the radius (default square)
  --format   text table (default), CSV or GeoJSON`;

const fail = (m) => { console.error(m); process.exit(2); };
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(USAGE); process.exit(args.length ? 0 : 2); }

const o = { radius: 5, unit: 'km', size: 7, shape: 'square', format: 'text' };
const pos = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    if (!(k in o)) fail(`Unknown option ${a}`);
    o[k] = args[++i];
    if (o[k] === undefined) fail(`Missing value for ${a}`);
  } else pos.push(a);
}
const c = G.parseLatLng(pos.join(' '));
if (!c) fail('Give the center as "lat,lng" or a Google Maps URL.');
if (!['km', 'mi'].includes(o.unit)) fail('--unit must be km or mi');
if (!['square', 'circle'].includes(o.shape)) fail('--shape must be square or circle');
const grid = G.generate({ lat: c.lat, lng: c.lng, radius: o.radius, unit: o.unit, size: o.size, shape: o.shape });
if (!grid.ok) fail(grid.errors.join('\n'));

if (o.format === 'csv') process.stdout.write(G.toCSV(grid));
else if (o.format === 'geojson') console.log(JSON.stringify(G.toGeoJSON(grid), null, 1));
else if (o.format === 'text') {
  const u = grid.options.unit;
  console.log(`Center ${c.lat}, ${c.lng}  ${o.size}x${o.size} ${grid.options.shape}, radius ${o.radius} ${u}, step ${grid.step.toFixed(3)} ${u}, ${grid.points.length} points`);
  console.log(`Area about ${G.coverageKm2(grid).toFixed(1)} km2\n`);
  console.log('id     lat          lng           dist km   bearing');
  grid.points.forEach((p) => console.log(`${p.id.padEnd(6)} ${p.lat.toFixed(6).padStart(11)}  ${p.lng.toFixed(6).padStart(12)}  ${p.distanceKm.toFixed(3).padStart(8)}  ${p.bearing.toFixed(1).padStart(6)}`));
} else fail('--format must be text, csv or geojson');
