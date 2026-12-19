import { describe, expect, it } from '@jest/globals';

import raw from '../assets/sources.json';
import { issueUrl, reportBody, reportText, reportTitle } from '../src/lib/report';
import { checkLinksFor, formatReference, loadSources, referencesFor, SOURCES } from '../src/lib/sources';

describe('sources', () => {
  it('loads the general references for mineral pages and everyday-use screens', () => {
    expect(SOURCES.intro).toBe('Properties are typical values compiled from standard references:');
    expect(referencesFor('minerals').map((r) => r.id)).toEqual(['handbook-of-mineralogy', 'mindat', 'rruff']);
    expect(referencesFor('uses').map((r) => r.id)).toEqual(['usgs-mcs-2025', 'usgs-critical-2025']);
    for (const r of SOURCES.references) expect(r.url).toMatch(/^https:\/\//);
    expect(SOURCES.references).toHaveLength(raw.references.length);
  });

  it('builds per-mineral check links from the name, URL-encoded', () => {
    expect(checkLinksFor('Native copper')).toEqual([
      { label: 'Check on Mindat', url: 'https://www.mindat.org/search.php?search=Native%20copper' },
      { label: 'Check on RRUFF', url: 'https://rruff.info/Native%20copper' },
    ]);
    expect(checkLinksFor('  ')).toEqual([]);
  });

  it('drops malformed entries', () => {
    const s = loadSources({
      intro: 'x',
      references: [
        { id: 'a', scope: 'minerals', title: 'A', publisher: 'P', url: 'http://insecure' },
        { id: 'b', scope: 'other', title: 'B', publisher: 'P', url: 'https://b' },
        { id: 'c', scope: 'uses', title: 'C', publisher: 'P', year: 2025, url: 'https://c' },
      ],
      check_links: [{ id: 'x', label: 'X', url: 'https://x/no-placeholder' }],
    });
    expect(s.references.map((r) => r.id)).toEqual(['c']);
    expect(s.checkLinks).toEqual([]);
    expect(formatReference(s.references[0])).toBe('C. P, 2025.');
  });
});

describe('report a problem', () => {
  const ctx = {
    screen: 'result' as const,
    mineralId: 'quartz',
    mineralName: 'Quartz',
    candidates: ['quartz', null, 'calcite'],
    appVersion: '1.2.3',
    platform: 'ios',
  };

  it('prefills a GitHub issue with ids and version only', () => {
    const url = issueUrl(ctx, 'https://github.com/ysna/GeoLens/');
    expect(url.startsWith('https://github.com/ysna/GeoLens/issues/new?title=')).toBe(true);
    const q = new URLSearchParams(url.split('?')[1]);
    expect(q.get('title')).toBe('Problem report: Quartz (result)');
    const body = q.get('body')!;
    expect(body).toBe(reportBody(ctx));
    expect(body).toContain('- [ ] Wrong identification');
    expect(body).toContain('- [ ] Wrong mineral data');
    expect(body).toContain('- [ ] App bug');
    expect(body).toContain('Mineral id: quartz');
    expect(body).toContain('Candidates: quartz, calcite');
    expect(body).toContain('App version: 1.2.3');
    expect(body).not.toMatch(/latitude|longitude|file:\/\//i);
  });

  it('works without a mineral and gives copyable text', () => {
    const c = { screen: 'mineral' as const, appVersion: '1.0.0' };
    expect(reportTitle(c)).toBe('Problem report (mineral)');
    expect(reportBody(c)).toContain('Mineral id: n/a');
    expect(reportText(c).startsWith('Problem report (mineral)\n\n**What was wrong?**')).toBe(true);
  });
});
