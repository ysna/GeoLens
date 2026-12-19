// Element weight-percent from an ideal chemical formula (used by validate.mjs and to fill `composition`).
// Handles nested parentheses/brackets, decimal subscripts and hydrate dots, e.g. "CuSO4·5H2O".
// Standard atomic weights: IUPAC abridged/conventional values.
export const ATOMIC_WEIGHTS = {
  H: 1.008, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.99,
  Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078,
  Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546,
  Zn: 65.38, As: 74.922, Sr: 87.62, Y: 88.906, Zr: 91.224, Mo: 95.95, Ag: 107.87, Sn: 118.71,
  Sb: 121.76, Ba: 137.33, La: 138.91, Ce: 140.12, Nd: 144.24, W: 183.84, Au: 196.97, Hg: 200.59,
  Pb: 207.2, Th: 232.04, U: 238.03,
};

/** Parse a formula into element -> atom count (insertion order = first appearance). Throws on bad input. */
export function parseFormula(formula) {
  const parts = String(formula).replace(/\s+/g, "").split(/[·•*]/);
  const total = new Map();
  for (const part of parts) {
    const m = /^(\d+(?:\.\d+)?)?(.*)$/.exec(part);
    const mult = m[1] ? parseFloat(m[1]) : 1;
    for (const [el, n] of parseGroup(m[2])) total.set(el, (total.get(el) ?? 0) + n * mult);
  }
  return total;
}

function parseGroup(s) {
  let i = 0;
  const num = () => {
    const m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (!m) return 1;
    i += m[0].length;
    return parseFloat(m[0]);
  };
  const walk = (close) => {
    const acc = new Map();
    const add = (el, n) => acc.set(el, (acc.get(el) ?? 0) + n);
    while (i < s.length) {
      const ch = s[i];
      if (ch === "(" || ch === "[") {
        i++;
        const inner = walk(ch === "(" ? ")" : "]");
        const k = num();
        for (const [el, n] of inner) add(el, n * k);
      } else if (ch === ")" || ch === "]") {
        if (ch !== close) throw new Error(`unbalanced "${ch}" in ${s}`);
        i++;
        return acc;
      } else {
        const m = /^[A-Z][a-z]?/.exec(s.slice(i));
        if (!m) throw new Error(`unexpected "${ch}" in ${s}`);
        if (!(m[0] in ATOMIC_WEIGHTS)) throw new Error(`unknown element ${m[0]} in ${s}`);
        i += m[0].length;
        add(m[0], num());
      }
    }
    if (close) throw new Error(`missing "${close}" in ${s}`);
    return acc;
  };
  return walk(null);
}

/** [{element, wt_pct}] rounded to 2 dp, in order of first appearance. */
export function composition(formula) {
  const counts = parseFormula(formula);
  let mass = 0;
  for (const [el, n] of counts) mass += ATOMIC_WEIGHTS[el] * n;
  return [...counts].map(([element, n]) => ({ element, wt_pct: Math.round((ATOMIC_WEIGHTS[element] * n * 10000) / mass) / 100 }));
}
