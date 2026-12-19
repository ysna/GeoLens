import raw from '../../assets/sources.json';

/**
 * General references for the "Sources" rows (data/sources.json, synced into assets by
 * `npm run sync-data`). These are the standard works the encyclopedia's typical values were compiled
 * from — not per-property citations. Pure (unit-tested).
 */

export type SourceScope = 'minerals' | 'uses';
export type Reference = {
  id: string;
  scope: SourceScope;
  title: string;
  authors: string;
  publisher: string;
  year: number | null;
  url: string;
};
export type CheckLink = { id: string; label: string; url: string };
export type Sources = { intro: string; references: Reference[]; checkLinks: CheckLink[] };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const https = (v: unknown) => (/^https:\/\/\S+$/.test(str(v)) ? str(v) : '');
const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null);

/** Tolerant loader: entries without a title or an https URL are dropped. */
export function loadSources(data: unknown): Sources {
  const d = rec(data);
  const references: Reference[] = [];
  for (const x of Array.isArray(d?.references) ? d.references : []) {
    const r = rec(x);
    if (!r) continue;
    const scope = r.scope === 'uses' ? 'uses' : r.scope === 'minerals' ? 'minerals' : null;
    const title = str(r.title);
    const url = https(r.url);
    if (!scope || !title || !url) continue;
    references.push({
      id: str(r.id) || title,
      scope,
      title,
      authors: str(r.authors),
      publisher: str(r.publisher),
      year: typeof r.year === 'number' && Number.isInteger(r.year) ? r.year : null,
      url,
    });
  }
  const checkLinks: CheckLink[] = [];
  for (const x of Array.isArray(d?.check_links) ? d.check_links : []) {
    const l = rec(x);
    const url = https(l?.url);
    if (!l || !str(l.label) || !url.includes('{name}')) continue;
    checkLinks.push({ id: str(l.id) || str(l.label), label: str(l.label), url });
  }
  return { intro: str(d?.intro), references, checkLinks };
}

export const SOURCES = loadSources(raw);

/** Intro line for the everyday-minerals / critical-minerals screens. */
export const USES_SOURCES_INTRO = 'For mineral uses and critical minerals, see these U.S. Geological Survey references:';

export function referencesFor(scope: SourceScope | 'all', s: Sources = SOURCES): Reference[] {
  return scope === 'all' ? s.references : s.references.filter((r) => r.scope === scope);
}

/** "Check this mineral" links for one mineral, built from its English name. */
export function checkLinksFor(name: string, s: Sources = SOURCES): { label: string; url: string }[] {
  const n = name.trim();
  if (!n) return [];
  return s.checkLinks.map((l) => ({ label: l.label, url: l.url.replace('{name}', encodeURIComponent(n)) }));
}

/** One-line citation: "Title. Authors. Publisher, Year." */
export function formatReference(r: Reference): string {
  const parts = [r.title, r.authors, [r.publisher, r.year].filter(Boolean).join(', ')].filter(Boolean);
  return parts.map((p) => (/[.)]$/.test(p) ? p : `${p}.`)).join(' ');
}
