import { describe, expect, it } from "vitest";
import { ApiError } from "../src/errors";
import { MAX_IMAGE_BYTES, decodedSize, parseRequest, sniffMediaType, validateBody } from "../src/validate";
import { fakeJpegB64, fakePngB64 } from "./helpers";

function expectBad(fn: () => unknown, re?: RegExp) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).code).toBe("bad_request");
    expect((e as ApiError).status).toBe(400);
    if (re) expect((e as ApiError).message).toMatch(re);
    return;
  }
  throw new Error("expected bad_request");
}

describe("validateBody", () => {
  it("accepts 1-3 jpeg images and fills observations with null, tests with []", () => {
    const r = validateBody({ images: [fakeJpegB64(), fakeJpegB64()] });
    expect(r.images).toHaveLength(2);
    expect(r.images[0]!.mediaType).toBe("image/jpeg");
    expect(r.observations).toEqual({ streak: null, hardness: null, magnetic: null, weight: null, acid: null, memo: null });
    expect(r.tests).toEqual([]);
  });
  it("rejects 0 or 4 images, and missing images", () => {
    expectBad(() => validateBody({ images: [] }), /1-3 photos/);
    expectBad(() => validateBody({ images: [1, 2, 3, 4].map(() => fakeJpegB64()) }), /1-3 photos/);
    expectBad(() => validateBody({}), /photos/);
    expectBad(() => validateBody(null));
    expectBad(() => validateBody([fakeJpegB64()]));
  });
  it("rejects invalid base64 and unknown formats", () => {
    expectBad(() => validateBody({ images: ["not base64!!"] }), /base64/);
    expectBad(() => validateBody({ images: [Buffer.alloc(500, 65).toString("base64")] }), /format/);
    expectBad(() => validateBody({ images: [""] }));
    expectBad(() => validateBody({ images: [123] }));
  });
  it("rejects oversize images", () => {
    expectBad(() => validateBody({ images: [fakeJpegB64(MAX_IMAGE_BYTES + 10)] }), /too large/);
  });
  it("strips data: prefix and whitespace, detects png", () => {
    const b64 = fakePngB64();
    const r = validateBody({ images: [`data:image/png;base64,${b64.slice(0, 40)}\n${b64.slice(40)}`] });
    expect(r.images[0]!.mediaType).toBe("image/png");
    expect(r.images[0]!.data).toBe(b64);
  });
  it("cleans observations and rejects bad types / too long", () => {
    const r = validateBody({ images: [fakeJpegB64()], observations: { streak: " reddish-brown ", magnetic: "", memo: null, extra: "x" } });
    expect(r.observations.streak).toBe("reddish-brown");
    expect(r.observations.magnetic).toBeNull();
    expect(r.observations).not.toHaveProperty("extra");
    expectBad(() => validateBody({ images: [fakeJpegB64()], observations: { streak: 5 } }), /streak/);
    expectBad(() => validateBody({ images: [fakeJpegB64()], observations: { memo: "a".repeat(501) } }), /memo/);
    expectBad(() => validateBody({ images: [fakeJpegB64()], observations: "x" }));
  });
});

describe("tests (next-test answers)", () => {
  const img = [fakeJpegB64()];
  it("accepts and cleans up to 10 tests", () => {
    const r = validateBody({
      images: img,
      tests: [{ test: " Streak ", question: "What color is the powder?\n", answer: " reddish-brown ", extra: 1 }, { test: "uv", answer: "Glows blue" }],
    });
    expect(r.tests).toEqual([
      { test: "streak", question: "What color is the powder?", answer: "reddish-brown" },
      { test: "uv", question: "", answer: "Glows blue" },
    ]);
  });
  it("rejects bad shapes, too many, too long, missing answers", () => {
    expectBad(() => validateBody({ images: img, tests: "streak" }), /array/);
    expectBad(() => validateBody({ images: img, tests: Array.from({ length: 11 }, () => ({ test: "streak", answer: "x" })) }), /max 10/);
    expectBad(() => validateBody({ images: img, tests: [null] }), /object/);
    expectBad(() => validateBody({ images: img, tests: [{ test: "streak" }] }), /no answer/);
    expectBad(() => validateBody({ images: img, tests: [{ test: "<script>", answer: "x" }] }), /test name/);
    expectBad(() => validateBody({ images: img, tests: [{ test: "x".repeat(33), answer: "x" }] }), /too long/);
    expectBad(() => validateBody({ images: img, tests: [{ test: "streak", question: "q".repeat(201), answer: "x" }] }), /too long/);
    expectBad(() => validateBody({ images: img, tests: [{ test: "streak", answer: "a".repeat(101) }] }), /too long/);
  });
});

describe("helpers", () => {
  it("decodedSize matches Buffer length", () => {
    for (const n of [100, 101, 102, 1000]) expect(decodedSize(Buffer.alloc(n).toString("base64"))).toBe(n);
  });
  it("sniffMediaType", () => {
    expect(sniffMediaType(fakeJpegB64())).toBe("image/jpeg");
    expect(sniffMediaType(fakePngB64())).toBe("image/png");
    expect(sniffMediaType(Buffer.from("RIFF0000WEBPVP8 ").toString("base64"))).toBe("image/webp");
    expect(sniffMediaType(Buffer.from("hello world!").toString("base64"))).toBeNull();
  });
});

describe("parseRequest", () => {
  const mk = (body: string, ct = "application/json") =>
    new Request("https://x/identify", { method: "POST", headers: { "content-type": ct }, body });
  it("requires JSON content-type and valid JSON", async () => {
    await expect(parseRequest(mk("{}", "text/plain"))).rejects.toMatchObject({ code: "bad_request" });
    await expect(parseRequest(mk("{oops"))).rejects.toMatchObject({ code: "bad_request" });
  });
  it("parses a valid request", async () => {
    const r = await parseRequest(mk(JSON.stringify({ images: [fakeJpegB64()], observations: { acid: "No reaction" }, tests: [] })));
    expect(r.observations.acid).toBe("No reaction");
  });
});
