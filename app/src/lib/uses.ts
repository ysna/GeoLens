import raw from '../../assets/uses.json';
import { getMineral } from './minerals';
import type { Mineral } from './types';

/**
 * "Minerals in everyday life" (data/uses.json, synced into assets by `npm run sync-data`): themes
 * (smartphone, EVs, …) whose items link a material to its source minerals, plus the critical-minerals
 * topic and discussion questions. Tolerant loader: unknown mineral ids are dropped. Pure (unit-tested).
 */

export type UseIcon =
  | 'phone-portrait-outline'
  | 'car-sport-outline'
  | 'sunny-outline'
  | 'business-outline'
  | 'restaurant-outline'
  | 'medkit-outline'
  | 'diamond-outline'
  | 'alert-circle-outline'
  | 'magnet-outline'
  | 'flask-outline'
  | 'earth-outline';

export type UseItem = { material: string; does: string; minerals: string[]; other: string; note: string };
export type UseTheme = {
  id: string;
  title: string;
  short: string;
  icon: UseIcon;
  hook: string;
  critical: boolean;
  items: UseItem[];
  questions: string[];
};
export type CriticalCard = { id: string; title: string; icon: UseIcon; summary: string; minerals: string[]; body: string[] };
export type CriticalTopic = { title: string; hook: string; cards: CriticalCard[]; questions: string[] };
/** One "Used in" entry for a mineral page. */
export type UsedIn = { theme: UseTheme; materials: string[] };

const ICONS: UseIcon[] = [
  'phone-portrait-outline',
  'car-sport-outline',
  'sunny-outline',
  'business-outline',
  'restaurant-outline',
  'medkit-outline',
  'diamond-outline',
  'alert-circle-outline',
  'magnet-outline',
  'flask-outline',
  'earth-outline',
];
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const icon = (v: unknown): UseIcon => (ICONS.includes(v as UseIcon) ? (v as UseIcon) : 'earth-outline');
const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null);

type Lookup = (id: string) => Mineral | undefined;

export function loadThemes(data: unknown, lookup: Lookup = getMineral): UseTheme[] {
  const themes = rec(data)?.themes;
  if (!Array.isArray(themes)) return [];
  const out: UseTheme[] = [];
  for (const t of themes) {
    const r = rec(t);
    if (!r || !str(r.id) || !str(r.title)) continue;
    const items: UseItem[] = [];
    for (const it of Array.isArray(r.items) ? r.items : []) {
      const x = rec(it);
      if (!x || !str(x.material)) continue;
      items.push({
        material: str(x.material),
        does: str(x.does),
        minerals: strs(x.minerals).filter((id) => lookup(id)),
        other: str(x.other),
        note: str(x.note),
      });
    }
    if (!items.length) continue;
    out.push({
      id: str(r.id),
      title: str(r.title),
      short: str(r.short) || str(r.title),
      icon: icon(r.icon),
      hook: str(r.hook),
      critical: r.critical === true,
      items,
      questions: strs(r.questions),
    });
  }
  return out;
}

export function loadCritical(data: unknown, lookup: Lookup = getMineral): CriticalTopic {
  const c = rec(rec(data)?.critical);
  const cards: CriticalCard[] = [];
  for (const k of Array.isArray(c?.cards) ? c.cards : []) {
    const r = rec(k);
    if (!r || !str(r.title)) continue;
    cards.push({
      id: str(r.id) || str(r.title),
      title: str(r.title),
      icon: icon(r.icon),
      summary: str(r.summary),
      minerals: strs(r.minerals).filter((id) => lookup(id)),
      body: strs(r.body),
    });
  }
  return { title: str(c?.title) || 'Critical minerals', hook: str(c?.hook), cards, questions: strs(c?.questions) };
}

export const USE_THEMES = loadThemes(raw);
export const CRITICAL = loadCritical(raw);

export function getTheme(id: string, themes: UseTheme[] = USE_THEMES): UseTheme | undefined {
  return themes.find((t) => t.id === id);
}

/** Themes that use this mineral, with the materials it supplies there (theme order, no duplicates). */
export function usedIn(mineralId: string, themes: UseTheme[] = USE_THEMES): UsedIn[] {
  const out: UsedIn[] = [];
  for (const theme of themes) {
    const materials = theme.items.filter((i) => i.minerals.includes(mineralId)).map((i) => i.material);
    if (materials.length) out.push({ theme, materials: [...new Set(materials)] });
  }
  return out;
}
