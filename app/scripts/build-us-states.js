#!/usr/bin/env node
/**
 * Build assets/us-states.json: simplified US state outlines (50 states + DC) for the offline
 * "Minerals near you" state lookup. Source: us-atlas states-10m (U.S. Census Bureau cartographic
 * boundaries, public domain; package ISC). Dev-only: node scripts/build-us-states.js
 *
 * Output: { version, source, states: [{ code, name, bbox: [w,s,e,n], rings: [[lon,lat,lon,lat,...]] }] }
 * Rings are even-odd (holes are just more rings). Coordinates rounded to 0.01° (~1 km).
 */
const fs = require('fs');
const path = require('path');
const { feature } = require('topojson-client');
const { presimplify, simplify, quantile } = require('topojson-simplify');

const FIPS = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC',
  '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY',
  '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT',
  '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH',
  '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT',
  '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY',
};
const KEEP = Number(process.env.KEEP ?? 0.6); // quantile of point weights to keep (lower = simpler)
const MIN_RING_DEG2 = 0.004; // drop specks of islands smaller than this (~40 km²)

const topo = require('us-atlas/states-10m.json');
const pre = presimplify(topo);
const simple = simplify(pre, quantile(pre, KEEP));
const fc = feature(simple, simple.objects.states);

const r2 = (v) => Math.round(v * 100) / 100;
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return Math.abs(a / 2);
}
const states = [];
for (const f of fc.features) {
  const code = FIPS[String(f.id).padStart(2, '0')];
  if (!code) continue; // territories
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const rings = [];
  let biggest = 0;
  for (const poly of polys) for (const ring of poly) biggest = Math.max(biggest, ringArea(ring));
  for (const poly of polys) {
    for (const ring of poly) {
      const a = ringArea(ring);
      if (a < MIN_RING_DEG2 && a < biggest) continue;
      const flat = [];
      let pl, pa;
      for (const [lon, lat] of ring) {
        const x = r2(lon), y = r2(lat);
        if (x === pl && y === pa) continue;
        flat.push(x, y);
        pl = x; pa = y;
      }
      if (flat.length >= 6) rings.push(flat);
    }
  }
  let w = 180, s = 90, e = -180, n = -90;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    w = Math.min(w, r[i]); e = Math.max(e, r[i]); s = Math.min(s, r[i + 1]); n = Math.max(n, r[i + 1]);
  }
  states.push({ code, name: f.properties.name, bbox: [w, s, e, n], rings });
}
states.sort((a, b) => a.code.localeCompare(b.code));
if (states.length !== 51) throw new Error(`expected 51 states+DC, got ${states.length}`);
const out = { version: 1, source: 'us-atlas states-10m (U.S. Census Bureau, public domain), simplified', states };
const dst = path.resolve(__dirname, '..', 'assets', 'us-states.json');
fs.writeFileSync(dst, JSON.stringify(out));
const pts = states.reduce((a, st) => a + st.rings.reduce((b, r) => b + r.length / 2, 0), 0);
console.log(`Wrote ${path.relative(process.cwd(), dst)}: ${states.length} states, ${pts} points, ${(fs.statSync(dst).size / 1024).toFixed(1)} KB`);
