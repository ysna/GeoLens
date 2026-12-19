// Tool input_schema == response schema (docs/CONTRACT.md v2 + v3 additions). For strict tool use every object has
// additionalProperties:false and every field is required. Numeric ranges and array lengths may not be
// supported by strict schemas, so normalize.ts enforces them on the server.
import { TEST_IDS } from "./tests";

const str = { type: "string" } as const;
const strArr = { type: "array", items: { type: "string" } } as const;

export const CANDIDATE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "id", "name", "formula", "probability", "mohs", "streak", "luster",
    "crystal_system", "density", "cleavage", "formation_environment", "why", "look_alikes",
  ],
  properties: {
    id: { anyOf: [{ type: "string" }, { type: "null" }], description: "id from the mineral list, or null if not listed" },
    name: { type: "string", description: "Standard English mineral (or rock / material) name, e.g. \"Quartz\"" },
    formula: { type: "string", description: "Chemical formula; empty string for rocks, glass, slag etc." },
    probability: { type: "integer", description: "Integer 0-100. Sum over candidates <= 100" },
    mohs: { type: "string", description: "Mohs hardness, e.g. \"7\" or \"2.5-3\"" },
    streak: str,
    luster: str,
    crystal_system: { type: "string", description: "Crystal system; empty string if not applicable" },
    density: { type: "string", description: "Specific gravity, e.g. \"2.65\"" },
    cleavage: {
      type: "string",
      description: "Cleavage (or fracture if none), e.g. \"perfect rhombohedral in 3 directions\"; empty string if not applicable",
    },
    formation_environment: {
      type: "string",
      description: "1-2 short sentences on how and where it forms (igneous, metamorphic, sedimentary, hydrothermal, weathering, ...)",
    },
    why: { type: "string", description: "Evidence for this candidate, tied to photo features and user tests" },
    look_alikes: { ...strArr, description: "Confusable minerals and how to tell them apart" },
  },
} as const;

export const NEXT_TEST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["test", "question", "how", "options"],
  properties: {
    test: { type: "string", enum: [...TEST_IDS], description: "Which cheap home test to do next" },
    question: { type: "string", description: "Short question the user answers, e.g. \"What color is the powder?\"" },
    how: { type: "string", description: "1-2 safe, beginner-friendly sentences on how to do the test" },
    options: { ...strArr, description: "2-5 mutually exclusive answer options" },
  },
} as const;

export const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "is_mineral", "summary", "confidence", "photo_agreement", "agreement_note", "observed",
    "candidates", "next_test", "safety", "retake_tips",
  ],
  properties: {
    is_mineral: { type: "boolean" },
    summary: { type: "string", description: "One or two sentences" },
    confidence: { type: "string", enum: ["high", "medium", "low"], description: "Honest confidence in the top candidate" },
    photo_agreement: {
      type: "string",
      enum: ["consistent", "mixed", "single"],
      description: "single if one photo; consistent if all photos show the same specimen and support one verdict; mixed otherwise",
    },
    agreement_note: { type: "string", description: "Why photos disagree (if mixed); otherwise empty string" },
    observed: { ...strArr, description: "Features directly visible in the photos" },
    candidates: { type: "array", items: CANDIDATE_SCHEMA, description: "At most 3, sorted by probability descending" },
    next_test: { anyOf: [NEXT_TEST_SCHEMA, { type: "null" }], description: "The ONE best next home test, or null" },
    safety: { type: "string", description: "Toxic / radioactive / asbestos warnings; empty string if none" },
    retake_tips: { ...strArr, description: "Photo retake tips; empty array if not needed" },
  },
} as const;

export const TOOL_NAME = "report_identification";

export const IDENTIFY_TOOL = {
  name: TOOL_NAME,
  description:
    "Report the identification result to the app. When your analysis is done, call this tool exactly once with the result.",
  input_schema: RESPONSE_SCHEMA,
  strict: true,
};
