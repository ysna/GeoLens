// Tool input_schema == 응답 스키마 (docs/CONTRACT.md). strict 도구용으로 모든 객체에
// additionalProperties:false + 전 필드 required. 숫자 범위·개수 제한은 strict 스키마가
// 지원하지 않을 수 있어 서버의 normalize 단계에서 강제한다.
const str = { type: "string" } as const;
const strArr = { type: "array", items: { type: "string" } } as const;

export const CANDIDATE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "id", "name_ko", "name_en", "formula", "probability", "mohs", "streak", "luster",
    "crystal_system", "density", "why", "confirm_tests", "look_alikes",
  ],
  properties: {
    id: { anyOf: [{ type: "string" }, { type: "null" }], description: "광물 목록의 id. 목록에 없으면 null" },
    name_ko: { type: "string", description: "한국 표준 광물명 (예: 석영, 방해석)" },
    name_en: str,
    formula: { type: "string", description: "화학식. 암석·유리 등은 빈 문자열" },
    probability: { type: "integer", description: "0~100 정수. 후보 합계 100 이하" },
    mohs: { type: "string", description: "모스 경도 (예: \"7\", \"2.5~3\")" },
    streak: { type: "string", description: "조흔색" },
    luster: { type: "string", description: "광택" },
    crystal_system: { type: "string", description: "결정계. 해당 없으면 빈 문자열" },
    density: { type: "string", description: "비중 (예: \"2.65\")" },
    why: { type: "string", description: "이 후보로 판단한 근거 (사진 특징·사용자 관찰과 연결)" },
    confirm_tests: { ...strArr, description: "집에서 할 수 있는 확인 시험" },
    look_alikes: { ...strArr, description: "헷갈리기 쉬운 광물과 구별 포인트" },
  },
} as const;

export const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["is_mineral", "summary", "observed", "candidates", "safety", "retake_tips"],
  properties: {
    is_mineral: { type: "boolean" },
    summary: { type: "string", description: "한두 문장 총평" },
    observed: { ...strArr, description: "사진에서 직접 관찰한 특징" },
    candidates: { type: "array", items: CANDIDATE_SCHEMA, description: "최대 3개, 확률 내림차순" },
    safety: { type: "string", description: "방사성·독성·석면 등 경고. 없으면 빈 문자열" },
    retake_tips: { ...strArr, description: "재촬영 요령. 필요 없으면 빈 배열" },
  },
} as const;

export const TOOL_NAME = "report_identification";

export const IDENTIFY_TOOL = {
  name: TOOL_NAME,
  description:
    "광물 감별 결과를 앱에 전달한다. 분석이 끝나면 반드시 이 도구를 정확히 한 번 호출해 결과를 보고한다.",
  input_schema: RESPONSE_SCHEMA,
  strict: true,
};
