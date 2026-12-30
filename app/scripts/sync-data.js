#!/usr/bin/env node
/**
 * Copy ../data/minerals.json, lookalikes.json, uses.json, sources.json, relationships.json, questions.json and
 * missions.json, places.json and photos.json (monorepo data folder) to app/assets/.
 * Metro does not bundle files outside the project root, so the app keeps its own copy.
 * Usage: npm run sync-data
 */
const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', '..', 'data', 'minerals.json');
const dst = path.resolve(__dirname, '..', 'assets', 'minerals.json');

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

if (!fs.existsSync(src)) fail(`Source not found: ${src}`);
let data;
try {
  data = JSON.parse(fs.readFileSync(src, 'utf8'));
} catch (e) {
  fail(`Could not parse minerals.json: ${e.message}`);
}
if (!Array.isArray(data)) fail('minerals.json must be an array.');

const v1 = data.filter((m) => m && typeof m.name_ko === 'string' && typeof m.name !== 'string');
if (v1.length) {
  fail(
    `${v1.length} entries are still in the v1 (Korean) format (name_ko, no name). ` +
      'Convert data/minerals.json to the v2 contract first, then re-run npm run sync-data.'
  );
}

const MAGNETIC = new Set(['none', 'weak', 'strong']);
const problems = [];
const ids = new Set();
for (const [i, m] of data.entries()) {
  const where = `#${i} (${m && m.id})`;
  if (!m || typeof m.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(m.id)) problems.push(`${where}: bad id`);
  if (!m || typeof m.name !== 'string' || !m.name) problems.push(`${where}: missing name`);
  if (m && m.magnetic !== undefined && !MAGNETIC.has(m.magnetic)) problems.push(`${where}: magnetic must be none|weak|strong`);
  if (m && m.aliases !== undefined && !Array.isArray(m.aliases)) problems.push(`${where}: aliases must be an array`);
  if (m && ids.has(m.id)) problems.push(`${where}: duplicate id`);
  if (m) ids.add(m.id);
}
if (problems.length) fail(`minerals.json has ${problems.length} problem(s):\n  ${problems.slice(0, 20).join('\n  ')}`);

fs.writeFileSync(dst, JSON.stringify(data, null, 2) + '\n');
console.log(`Copied ${data.length} minerals to ${path.relative(process.cwd(), dst)}.`);

// Look-alike sets: validated against minerals.json by ../data/validate-lookalikes.mjs, then copied.
const laSrc = path.resolve(__dirname, '..', '..', 'data', 'lookalikes.json');
const laDst = path.resolve(__dirname, '..', 'assets', 'lookalikes.json');
if (!fs.existsSync(laSrc)) fail(`Source not found: ${laSrc}`);
try {
  require('child_process').execFileSync(
    process.execPath,
    [path.resolve(__dirname, '..', '..', 'data', 'validate-lookalikes.mjs'), laSrc, src],
    { stdio: 'inherit' }
  );
} catch {
  fail('lookalikes.json is invalid (see above).');
}
const sets = JSON.parse(fs.readFileSync(laSrc, 'utf8'));
fs.writeFileSync(laDst, JSON.stringify(sets, null, 2) + '\n');
console.log(`Copied ${sets.sets.length} look-alike sets to ${path.relative(process.cwd(), laDst)}.`);

// Everyday uses + critical minerals: validated by ../data/validate-uses.mjs, then copied.
const usesSrc = path.resolve(__dirname, '..', '..', 'data', 'uses.json');
const usesDst = path.resolve(__dirname, '..', 'assets', 'uses.json');
if (!fs.existsSync(usesSrc)) fail(`Source not found: ${usesSrc}`);
try {
  require('child_process').execFileSync(
    process.execPath,
    [path.resolve(__dirname, '..', '..', 'data', 'validate-uses.mjs'), usesSrc, src],
    { stdio: 'inherit' }
  );
} catch {
  fail('uses.json is invalid (see above).');
}
const uses = JSON.parse(fs.readFileSync(usesSrc, 'utf8'));
fs.writeFileSync(usesDst, JSON.stringify(uses, null, 2) + '\n');
console.log(`Copied ${uses.themes.length} everyday-use themes to ${path.relative(process.cwd(), usesDst)}.`);

// General references ("Sources" rows): validated by ../data/validate-sources.mjs, then copied.
const srcSrc = path.resolve(__dirname, '..', '..', 'data', 'sources.json');
const srcDst = path.resolve(__dirname, '..', 'assets', 'sources.json');
if (!fs.existsSync(srcSrc)) fail(`Source not found: ${srcSrc}`);
try {
  require('child_process').execFileSync(
    process.execPath,
    [path.resolve(__dirname, '..', '..', 'data', 'validate-sources.mjs'), srcSrc],
    { stdio: 'inherit' }
  );
} catch {
  fail('sources.json is invalid (see above).');
}
const sources = JSON.parse(fs.readFileSync(srcSrc, 'utf8'));
fs.writeFileSync(srcDst, JSON.stringify(sources, null, 2) + '\n');
console.log(`Copied ${sources.references.length} references to ${path.relative(process.cwd(), srcDst)}.`);

// Learning extras (related minerals, inquiry questions, field missions): each validated against
// minerals.json by its ../data/validate-*.mjs, then copied.
for (const [name, validator, count] of [
  ['relationships.json', 'validate-relationships.mjs', (d) => `${d.relations.length} mineral relationships`],
  ['questions.json', 'validate-questions.mjs', (d) => `questions for ${Object.keys(d.minerals).length} minerals`],
  ['missions.json', 'validate-missions.mjs', (d) => `${d.missions.length} field missions`],
  ['places.json', 'validate-places.mjs', (d) => `${Object.keys(d.places).length} map pins`],
]) {
  const from = path.resolve(__dirname, '..', '..', 'data', name);
  const to = path.resolve(__dirname, '..', 'assets', name);
  if (!fs.existsSync(from)) fail(`Source not found: ${from}`);
  try {
    require('child_process').execFileSync(
      process.execPath,
      [path.resolve(__dirname, '..', '..', 'data', validator), from, src],
      { stdio: 'inherit' }
    );
  } catch {
    fail(`${name} is invalid (see above).`);
  }
  const d = JSON.parse(fs.readFileSync(from, 'utf8'));
  fs.writeFileSync(to, JSON.stringify(d, null, 2) + '\n');
  console.log(`Copied ${count(d)} to ${path.relative(process.cwd(), to)}.`);
}

// Real mineral photos (data/photos.json → app/assets/photos.json). Images live in app/assets/minerals/;
// Metro needs a static require() per image, so src/lib/photo-assets.ts is generated here.
{
  const from = path.resolve(__dirname, '..', '..', 'data', 'photos.json');
  const to = path.resolve(__dirname, '..', 'assets', 'photos.json');
  const gen = path.resolve(__dirname, '..', 'src', 'lib', 'photo-assets.ts');
  if (!fs.existsSync(from)) fail(`Source not found: ${from}`);
  try {
    require('child_process').execFileSync(
      process.execPath,
      [
        path.resolve(__dirname, '..', '..', 'data', 'validate-photos.mjs'),
        from,
        src,
        path.resolve(__dirname, '..', 'assets', 'minerals'),
      ],
      { stdio: 'inherit' }
    );
  } catch {
    fail('photos.json is invalid (see above).');
  }
  const d = JSON.parse(fs.readFileSync(from, 'utf8'));
  fs.writeFileSync(to, JSON.stringify(d, null, 2) + '\n');
  const files = Object.values(d.photos).flatMap((list) => list.map((p) => p.file)).sort();
  const lines = files.map((f) => `  ${JSON.stringify(f)}: require('../../assets/minerals/${f}'),`);
  fs.writeFileSync(
    gen,
    [
      '// Generated by scripts/sync-data.js from data/photos.json. Do not edit by hand.',
      '/* eslint-disable @typescript-eslint/no-require-imports */',
      'export const PHOTO_ASSETS: Record<string, number> = {',
      ...lines,
      '};',
      '',
    ].join('\n')
  );
  console.log(`Copied ${files.length} mineral photos to ${path.relative(process.cwd(), to)}.`);
}

// docs/PHOTO_CREDITS.md: one row per bundled photo (mineral photos + the two "Try a sample" photos).
{
  const d = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'data', 'photos.json'), 'utf8'));
  const sampleFile = path.resolve(__dirname, '..', 'assets', 'sample', 'credits.json');
  const sample = fs.existsSync(sampleFile) ? JSON.parse(fs.readFileSync(sampleFile, 'utf8')) : [];
  const names = new Map(data.map((m) => [m.id, m.name]));
  const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  const link = (u) => (u ? `[${cell(decodeURIComponent(u.replace(/^.*\/wiki\//, '')).replace(/_/g, ' '))}](${u})` : 'Own photo');
  const author = (credit) => cell(String(credit).replace(/^Photo:\s*/, '').replace(/\s*\/\s*Wikimedia Commons$/, ''));
  const rows = [];
  for (const [id, list] of Object.entries(d.photos)) {
    for (const p of list) {
      rows.push(`| \`app/assets/minerals/${p.file}\` | ${cell(names.get(id) ?? id)} | ${cell(p.caption)} | ${author(p.credit)} | ${cell(p.license)} | ${link(p.source_url)} |`);
    }
  }
  const total = rows.length;
  const out = [
    '# Photo credits',
    '',
    '<!-- Generated by app/scripts/sync-data.js from data/photos.json and app/assets/sample/credits.json. Do not edit by hand. -->',
    '',
    'GeoLens bundles real mineral photos under open licenses. Each photo is shown in the app with its',
    'author and license, and links to its source page. Wikimedia Commons photos were only resized',
    '(long edge 800 px) and re-encoded as JPEG with metadata removed; they are otherwise unchanged and',
    'stay under their original license. License texts: https://creativecommons.org/licenses/',
    '',
    `## Mineral pages (${total} photos)`,
    '',
    '| File | Mineral | Caption | Author | License | Source |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '## "Try a sample specimen" (calcite)',
    '',
    '| File | Author | License | Source |',
    '| --- | --- | --- | --- |',
    ...sample.map((c) => `| \`app/assets/sample/${c.file}\` | ${cell(c.author)} | ${cell(c.license)} | ${link(c.sourceUrl)} |`),
    '',
  ];
  const dst = path.resolve(__dirname, '..', '..', 'docs', 'PHOTO_CREDITS.md');
  fs.writeFileSync(dst, out.join('\n'));
  console.log(`Wrote ${total + sample.length} photo credits to ${path.relative(process.cwd(), dst)}.`);
}
