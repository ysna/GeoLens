import raw from '../../assets/minerals.json';
import type { Mineral } from './types';

/** 번들된 오프라인 도감 데이터. `npm run sync-data` 로 ../data/minerals.json 에서 갱신. */
export const MINERALS: Mineral[] = (raw as unknown as Mineral[]).filter(
  (m) => m && typeof m.id === 'string'
);

const BY_ID = new Map(MINERALS.map((m) => [m.id.toLowerCase(), m]));

export function getMineral(id: string | null | undefined): Mineral | undefined {
  return id ? BY_ID.get(id.toLowerCase()) : undefined;
}

/** 한글/영문 이름·별칭으로 검색 (공백·대소문자 무시) */
export function searchMinerals(query: string, list: Mineral[] = MINERALS): Mineral[] {
  const q = norm(query);
  const sorted = [...list].sort((a, b) => a.name_ko.localeCompare(b.name_ko, 'ko'));
  if (!q) return sorted;
  const scored: { m: Mineral; s: number }[] = [];
  for (const m of sorted) {
    const names = [m.name_ko, m.name_en, ...(m.aliases_ko ?? []), m.id].map(norm);
    let s = 0;
    if (names.some((n) => n === q)) s = 3;
    else if (names.some((n) => n.startsWith(q))) s = 2;
    else if (names.some((n) => n.includes(q)) || norm(m.formula).includes(q)) s = 1;
    if (s) scored.push({ m, s });
  }
  return scored.sort((a, b) => b.s - a.s).map((x) => x.m);
}

function norm(s: string | undefined): string {
  return (s ?? '').toLowerCase().replace(/[\s\-_·]/g, '');
}

export function formatRange(min: number, max: number): string {
  if (min == null && max == null) return '';
  if (min === max || max == null) return String(min);
  return `${min}~${max}`;
}
