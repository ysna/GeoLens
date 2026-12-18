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
  summary: "석영일 가능성이 높습니다.",
  observed: ["무색 투명", "육각기둥 결정", "유리광택"],
  candidates: [
    { id: "quartz", name_ko: "석영", name_en: "Quartz", formula: "SiO2", probability: 72, mohs: "7", streak: "흰색",
      luster: "유리광택", crystal_system: "삼방정계", density: "2.65", why: "육각기둥, 유리광택",
      confirm_tests: ["유리 긁기"], look_alikes: ["방해석: 산 반응"] },
  ],
  safety: "",
  retake_tips: [],
};
export function anthropicOk(input: unknown, stop = "tool_use") {
  return new Response(
    JSON.stringify({ content: [{ type: "tool_use", id: "toolu_1", name: "report_identification", input }], stop_reason: stop, usage: {} }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}
