export function fakeJpegB64(size = 2000): string {
  const buf = Buffer.alloc(size, 7);
  buf[0] = 0xff; buf[1] = 0xd8; buf[2] = 0xff; buf[3] = 0xe0;
  return buf.toString("base64");
}
export function fakePngB64(size = 500): string {
  const buf = Buffer.alloc(size, 1);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf);
  return buf.toString("base64");
}
export const sampleToolInput = {
  is_mineral: true,
  summary: "Probably quartz.",
  confidence: "medium",
  photo_agreement: "single",
  agreement_note: "",
  observed: ["colorless and transparent", "hexagonal prism", "vitreous luster"],
  candidates: [
    { id: "quartz", name: "Quartz", formula: "SiO2", probability: 72, mohs: "7", streak: "white",
      luster: "vitreous", crystal_system: "trigonal", density: "2.65", cleavage: "none (conchoidal fracture)",
      formation_environment: "Crystallizes from silica-rich magmas and in hydrothermal veins.", why: "hexagonal prism, glassy luster",
      look_alikes: ["Calcite: fizzes in vinegar, much softer"] },
  ],
  next_test: {
    test: "hardness", question: "Does it scratch glass?", how: "Press a sharp edge firmly across a glass bottle.",
    options: ["Scratches glass", "Does not scratch glass"],
  },
  safety: "",
  retake_tips: [],
};
export function anthropicOk(input: unknown, stop = "tool_use") {
  return new Response(
    JSON.stringify({ content: [{ type: "tool_use", id: "toolu_1", name: "report_identification", input }], stop_reason: stop, usage: {} }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

/**
 * Minimal D1Database mock backed by Node's built-in SQLite (node:sqlite), with the real migration applied.
 * Loaded via process.getBuiltinModule so the worker tsconfig needs no Node types.
 */
export function mockD1(): { db: D1Database; raw: any; failInsert: (on: boolean) => void } {
  const proc = (globalThis as any).process;
  const { DatabaseSync } = proc.getBuiltinModule("node:sqlite");
  const fs = proc.getBuiltinModule("node:fs");
  const path = proc.getBuiltinModule("node:path");
  const raw = new DatabaseSync(":memory:");
  raw.exec(fs.readFileSync(path.resolve(proc.cwd(), "migrations/0001_feedback.sql"), "utf8"));
  let fail = false;
  const db = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...v: unknown[]) {
          params = v;
          return stmt;
        },
        async run() {
          if (fail && /^\s*INSERT/i.test(sql)) throw new Error("D1_ERROR: simulated");
          const r = raw.prepare(sql).run(...params);
          return { success: true, meta: { changes: r.changes } };
        },
        async first<T>() {
          return (raw.prepare(sql).get(...params) ?? null) as T | null;
        },
        async all<T>() {
          return { success: true, results: raw.prepare(sql).all(...params) as T[] };
        },
      };
      return stmt;
    },
  };
  return { db: db as unknown as D1Database, raw, failInsert: (on: boolean) => { fail = on; } };
}
