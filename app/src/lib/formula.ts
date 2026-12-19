/**
 * Display helpers for mineral facts (pure, unit-tested): chemical formulas with Unicode subscripts,
 * Mohs "7 / 10", first-sentence summaries and a hero tint from a color name.
 */

const SUB: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '-': '₋',
  x: 'ₓ',
  '.': '.',
};

const toSub = (s: string) => [...s].map((c) => SUB[c] ?? c).join('');

/**
 * "SiO2" → "SiO₂", "CaSO4·2H2O" → "CaSO₄·2H₂O", "SiO2·nH2O" → "SiO₂·nH₂O",
 * "(Ca,Na)2-3Al3" → "(Ca,Na)₂₋₃Al₃", "Fe(1-x)S" → "Fe₁₋ₓS".
 * Counts after an element symbol or a closing bracket become subscripts; a hydrate coefficient right
 * after "·" stays full size.
 */
export function formatFormula(formula: string): string {
  if (!formula) return '';
  // Non-stoichiometric index written in brackets right after an element: Fe(1-x)S → Fe₁₋ₓS.
  let f = formula.replace(/([A-Za-z])\(([0-9x.\-]+)\)/g, (_, el: string, idx: string) => el + toSub(idx));
  // Hydrate coefficient after the middle dot (·2H2O, ·10-12H2O, ·nH2O) stays normal: protect it.
  const parts = f.split('·');
  f = parts
    .map((part, i) => {
      let lead = '';
      let rest = part;
      if (i > 0) {
        const m = /^([0-9.]+(?:-[0-9.]+)?|n)/.exec(part);
        if (m) {
          lead = m[1].replace('-', '–');
          rest = part.slice(m[1].length);
        }
      }
      // A count follows a letter or a closing bracket: digits, optionally a decimal or a range.
      rest = rest.replace(/([A-Za-z)\]])([0-9]+(?:\.[0-9]+)?(?:-[0-9]+(?:\.[0-9]+)?)?)/g, (_, pre: string, num: string) => pre + toSub(num));
      return lead + rest;
    })
    .join('·');
  return f;
}

/** Mohs as "7 / 10" or "2.5–3 / 10"; "" when unknown. */
export function formatMohs(min: number, max: number): string {
  const hasMin = Number.isFinite(min);
  const hasMax = Number.isFinite(max);
  if (!hasMin && !hasMax) return '';
  const v = !hasMax || min === max ? String(hasMin ? min : max) : !hasMin ? String(max) : `${min}–${max}`;
  return `${v} / 10`;
}

/** Server strings like "6-6.5" or "7" → "6–6.5 / 10". */
export function formatMohsText(mohs: string): string {
  const t = (mohs ?? '').trim();
  if (!t) return '';
  if (/\/\s*10/.test(t)) return t;
  return `${t.replace(/\s*-\s*/g, '–')} / 10`;
}

/** First sentence of a description (keeps "e.g." and decimals intact). */
export function firstSentence(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  const m = /^.*?[.!?](?=\s+[A-Z(]|$)/.exec(t);
  return (m ? m[0] : t).trim();
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const COLOR_WORDS: [RegExp, string][] = [
  [/colou?rless|clear/, '#dbe8f2'],
  [/white/, '#efe9e4'],
  [/black/, '#3a3f4b'],
  [/gr[ae]y|silver|steel|lead/, '#a2abb8'],
  [/brown|bronze/, '#a97a55'],
  [/copper/, '#c8754a'],
  [/red|scarlet|crimson/, '#d6575a'],
  [/orange/, '#f2a05a'],
  [/yellow|golden|gold|brass/, '#f1cf5a'],
  [/green|emerald|olive|pistachio/, '#74c493'],
  [/blue|azure|indigo|sky/, '#75a6e0'],
  [/purple|violet|lilac|lavender/, '#b590dc'],
  [/pink|rose/, '#f6a9bb'],
];

/** "yellow-brown" → brown, "copper red" → red: the last color word is the noun. Coral when unknown. */
export function colorHex(name: string | undefined): string {
  const s = (name ?? '').toLowerCase();
  let best: { at: number; hex: string } | null = null;
  for (const [re, hex] of COLOR_WORDS) {
    const g = new RegExp(re.source, 'g');
    let m: RegExpExecArray | null;
    while ((m = g.exec(s))) {
      if (!best || m.index >= best.at) best = { at: m.index, hex };
    }
  }
  return best?.hex ?? '#ffb3ae';
}

/** True when white text reads better than navy ink on this fill. */
export function isDark(hex: string): boolean {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}
