/// <reference types="node" />
import Ionicons from '@expo/vector-icons/Ionicons';
import { describe, expect, it } from '@jest/globals';
import fs from 'fs';
import path from 'path';

import missionsRaw from '../assets/missions.json';
import questionsRaw from '../assets/questions.json';
import relRaw from '../assets/relationships.json';
import { getMineral, MINERALS } from '../src/lib/minerals';
import { createMissionStore, getMission, groupMissions, LAB_RULE, loadMissions, missionRule, MISSIONS, parseDone, PHOTO_ONLY } from '../src/lib/missions';
import { memoryKV } from '../src/lib/history-core';
import { colorWords, CURATED, generateQuestions, loadQuestions, questionsFor, testQuestion, thinkAboutIt } from '../src/lib/questions';
import {
  loadRelationships,
  RELATION_TYPES,
  relatedTo,
  relationLabel,
  RELATIONSHIPS,
  varietiesOf,
} from '../src/lib/relationships';

const DATA = path.join(__dirname, '../../data');

describe('data files are in sync with data/', () => {
  it.each(['relationships.json', 'questions.json', 'missions.json'])('%s', (f) => {
    expect(JSON.parse(fs.readFileSync(path.join(__dirname, '../assets', f), 'utf8'))).toEqual(
      JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
    );
  });
});

describe('mineral relationships', () => {
  it('uses only real mineral ids, valid types, no self-relations or duplicates', () => {
    expect(relRaw.relations.length).toBeGreaterThanOrEqual(20);
    expect(RELATIONSHIPS.relations.length).toBe(relRaw.relations.length); // loader dropped nothing
    const keys = new Set<string>();
    for (const r of relRaw.relations) {
      expect(RELATION_TYPES).toContain(r.type);
      expect(getMineral(r.from)?.id).toBe(r.from);
      expect(getMineral(r.to)?.id).toBe(r.to);
      expect(r.from).not.toBe(r.to);
      const sym = r.type === 'polymorph' || r.type === 'associated';
      const key = `${r.type}:${sym ? [r.from, r.to].sort().join('|') : `${r.from}|${r.to}`}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
      expect(r.text.length).toBeLessThanOrEqual(140);
      expect(r.text.trim().endsWith('.')).toBe(true);
    }
  });

  it('polymorphs share a formula', () => {
    const f = (id: string) => getMineral(id)!.formula.replace(/^\(K,Na\)/, 'K');
    for (const r of RELATIONSHIPS.relations.filter((x) => x.type === 'polymorph')) expect([r.from, f(r.from)]).toEqual([r.from, f(r.to)]);
  });

  it('covers the classic pairs', () => {
    const has = (type: string, a: string, b: string) =>
      RELATIONSHIPS.relations.some((r) => r.type === type && ((r.from === a && r.to === b) || (r.from === b && r.to === a)));
    expect(has('polymorph', 'calcite', 'aragonite')).toBe(true);
    expect(has('polymorph', 'graphite', 'diamond')).toBe(true);
    expect(has('polymorph', 'kyanite', 'sillimanite')).toBe(true);
    expect(has('weathering', 'orthoclase', 'kaolinite')).toBe(true);
    expect(has('alteration', 'chalcopyrite', 'malachite')).toBe(true);
    expect(has('alteration', 'magnetite', 'hematite')).toBe(true);
    expect(has('associated', 'azurite', 'malachite')).toBe(true);
  });

  it('reads each relation from both sides', () => {
    const pyrite = relatedTo('pyrite');
    expect(pyrite.map((r) => `${r.label} ${r.other.id}`)).toEqual([
      'Same formula, new structure marcasite',
      'Alters to goethite',
      'Alters to limonite',
    ]);
    expect(relatedTo('goethite').map((r) => `${r.label} ${r.other.id}`)).toEqual(['Forms from pyrite']);
    expect(relatedTo('chalcedony')[0].label).toBe('Variety of');
    expect(relationLabel('weathering', false)).toBe('Weathered from');
    expect(relatedTo('opal')).toEqual([]);
  });

  it('lists named varieties only when they are aliases of that mineral', () => {
    expect(varietiesOf('quartz')).toEqual(expect.arrayContaining(['amethyst', 'citrine', 'rose quartz', 'smoky quartz']));
    for (const [id, names] of Object.entries(RELATIONSHIPS.varieties)) {
      const aliases = getMineral(id)!.aliases.map((a) => a.toLowerCase());
      for (const n of names) expect([id, aliases.includes(n.toLowerCase())]).toEqual([id, true]);
    }
    expect(varietiesOf('pyrite')).toEqual([]);
  });

  it('tolerant loader drops bad entries', () => {
    const r = loadRelationships({
      relations: [
        { type: 'polymorph', from: 'calcite', to: 'calcite', text: 'x.' },
        { type: 'cousin', from: 'calcite', to: 'aragonite', text: 'x.' },
        { type: 'associated', from: 'calcite', to: 'nope', text: 'x.' },
        { type: 'associated', from: 'galena', to: 'sphalerite', text: '' },
        { type: 'associated', from: 'galena', to: 'sphalerite', text: 'ok.' },
        { type: 'associated', from: 'galena', to: 'sphalerite', text: 'dup.' },
      ],
      varieties: { nope: ['x'], quartz: ['amethyst', 3] },
    });
    expect(r.relations).toEqual([{ type: 'associated', from: 'galena', to: 'sphalerite', text: 'ok.' }]);
    expect(r.varieties).toEqual({ quartz: ['amethyst'] });
  });
});

describe('questions to explore', () => {
  it('curated questions: 25+ known minerals, 2-4 open questions each', () => {
    const ids = Object.keys(questionsRaw.minerals);
    expect(ids.length).toBeGreaterThanOrEqual(25);
    for (const id of ids) {
      expect(getMineral(id)?.id).toBe(id);
      const qs = CURATED[id];
      expect(qs.length).toBeGreaterThanOrEqual(2);
      expect(qs.length).toBeLessThanOrEqual(4);
      for (const q of qs) expect(q.q.endsWith('?')).toBe(true);
    }
    expect(questionsFor(getMineral('quartz')!)[0].q).toMatch(/weathering/);
  });

  it('every mineral gets 2-4 questions; generated ones end in "?" and name the mineral', () => {
    for (const m of MINERALS) {
      const qs = questionsFor(m);
      expect([m.id, qs.length >= 2 && qs.length <= 4]).toEqual([m.id, true]);
      for (const q of qs) expect([m.id, q.q.endsWith('?'), q.q.length <= 140]).toEqual([m.id, true, true]);
      if (!CURATED[m.id]) for (const q of generateQuestions(m)) expect(q.q).toContain(m.name);
    }
  });

  it('generates from formation, relations, look-alikes, streak and hardness', () => {
    const q = (id: string) => generateQuestions(getMineral(id)!).map((x) => x.q);
    expect(q('goethite')[0]).toBe('Goethite can form from Pyrite. What did air or water change?');
    expect(q('topaz')[0]).toMatch(/pegmatites/);
    expect(q('dolomite')[1]).toBe('Dolomite and Calcite look alike. Which one safe test tells them apart?');
    expect(q('acanthite')[1]).toMatch(/streak of Acanthite black when the specimen can look lead gray/);
    expect(q('barite')[1]).toMatch(/hardness 3–3.5\. Would it scratch glass/);
    // Same colour family: no streak question (rutile streak pale brown, colour reddish brown).
    expect(q('rutile')[1]).not.toMatch(/streak/);
    expect(colorWords('pale brown')).toEqual(['brown']);
  });

  it('never suggests scratch or streak tests for hazardous minerals', () => {
    for (const m of MINERALS.filter((x) => x.hazard !== 'none')) {
      expect(testQuestion(m).q).toMatch(/better studied from photos/);
    }
  });

  it('think-about-it line for a top candidate', () => {
    expect(thinkAboutIt('quartz')).toBe(CURATED.quartz[0].q);
    expect(thinkAboutIt('nope')).toBeNull();
    expect(thinkAboutIt(null)).toBeNull();
  });

  it('tolerant loader keeps only questions ending in "?"', () => {
    expect(loadQuestions({ minerals: { quartz: [{ q: 'Why?' }, { q: 'Not a question' }, { q: 'How?', hint: 'h' }] } })).toEqual({
      quartz: [{ q: 'Why?' }, { q: 'How?', hint: 'h' }],
    });
  });
});

describe('field missions', () => {
  it('groups missions by kind; lab missions show the lab rule, never the photo-only line', () => {
    expect(groupMissions().map((g) => g.kind)).toEqual(['observe', 'lab', 'guided']);
    for (const m of MISSIONS) {
      expect(['observe', 'lab', 'guided']).toContain(m.kind);
      if (m.kind === 'lab') {
        expect(missionRule(m)).toBe(LAB_RULE);
        expect((missionsRaw.missions.find((x) => x.id === m.id) as { rule?: string }).rule).toBe(LAB_RULE);
      } else expect(missionRule(m)).toBe(PHOTO_ONLY);
      if (m.kind === 'observe') expect([m.goal, ...m.steps].join(' ')).not.toMatch(/scratch|streak|acid|vinegar|hardness|magnet/i);
    }
    expect(getMission('streak-hunt')?.kind).toBe('lab');
    expect(getMission('hardness-ladder')?.kind).toBe('lab');
    expect(getMission('three-minerals')?.kind).toBe('observe');
    expect(LAB_RULE).toBe("Use only known, safe specimens you own or a teaching kit. Don't test unknown or protected specimens.");
    expect(loadMissions({ missions: [{ id: 'x', title: 'X', steps: ['a'], kind: 'weird' }] })[0].kind).toBe('observe');
  });

  it('6-8 missions with 3-4 steps, a record list and a safety line', () => {
    expect(MISSIONS.length).toBe(missionsRaw.missions.length);
    expect(MISSIONS.length).toBeGreaterThanOrEqual(6);
    expect(MISSIONS.length).toBeLessThanOrEqual(8);
    const glyphs = Ionicons.glyphMap as Record<string, number>;
    for (const m of MISSIONS) {
      expect(m.steps.length).toBeGreaterThanOrEqual(3);
      expect(m.steps.length).toBeLessThanOrEqual(4);
      expect(m.record.length).toBeGreaterThan(0);
      expect(m.safety).not.toBe('');
      expect(glyphs[m.icon]).toBeDefined();
      const words = [m.title, m.goal, ...m.steps, ...m.record].join(' ');
      expect(words).not.toMatch(/\bcollect(ing)?\b|take (it|one) home|pick up\b/i);
    }
    expect(PHOTO_ONLY).toMatch(/Photograph, don’t collect/);
  });

  it('links only to screens that exist', () => {
    const app = path.join(__dirname, '../src/app');
    for (const m of MISSIONS.filter((x) => x.link)) {
      const href = m.link!.href;
      if (href.startsWith('/mineral/')) expect(getMineral(href.slice(9))).toBeDefined();
      else {
        const p = href === '/' ? '(tabs)/index' : ['history'].includes(href.slice(1)) ? `(tabs)${href}` : href.slice(1);
        const exists = fs.existsSync(path.join(app, `${p}.tsx`)) || fs.existsSync(path.join(app, p, 'index.tsx'));
        expect([href, exists]).toEqual([href, true]);
      }
    }
    expect(getMission('streak-hunt')?.link?.href).toBe('/mineral/hematite');
  });

  it('loader rejects external or unknown links', () => {
    const ms = loadMissions({
      missions: [
        { id: 'a', title: 'A', steps: ['x'], link: { label: 'Web', href: 'https://example.com' } },
        { id: 'a', title: 'dup', steps: ['x'] },
        { id: 'b', title: 'B', steps: [] },
        { id: 'c', title: 'C', steps: ['x'], link: { label: 'Near', href: '/minerals-near' } },
      ],
    });
    expect(ms.map((m) => [m.id, m.link?.href])).toEqual([
      ['a', undefined],
      ['c', '/minerals-near'],
    ]);
  });

  it('stores done missions in the KV store', async () => {
    const kv = memoryKV();
    const store = createMissionStore(kv);
    expect(await store.get()).toEqual([]);
    await store.setDone('streak-hunt', true);
    await store.setDone('streak-hunt', true);
    await store.setDone('buildings', true);
    expect(await createMissionStore(kv).get()).toEqual(['streak-hunt', 'buildings']);
    await store.setDone('streak-hunt', false);
    expect(parseDone(kv.data.get('missions:v1') ?? null)).toEqual(['buildings']);
    expect(parseDone('not json')).toEqual([]);
    expect(parseDone('{"done":[1,"x","x"]}')).toEqual(['x']);
  });

  it('Learn shows missions as one full-width card, not a tab', () => {
    const learn = fs.readFileSync(path.join(__dirname, '../src/app/(tabs)/learn.tsx'), 'utf8');
    expect(learn).toMatch(/<TopicCard topic=\{missions\} wide \/>/);
    expect(learn).toMatch(/href: '\/missions'/);
  });
});
