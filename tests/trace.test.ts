import { describe, expect, it } from "vitest";
import { describeTrace, startTrace, stepFrom } from "@/lib/rivals/trace";
import type { Change } from "@/lib/types";

const meta = { provider: "groq", model: "openai/gpt-oss-20b", tokensIn: 900, tokensOut: 100, latencyMs: 1500, cached: false, attempts: 1 };
const c = { prescore: 0.7, hunks: [{ before: ["$20"], after: ["$25", "new"], contextBefore: [], contextAfter: [] }], signals: { priceChanges: [{}], planChanges: [], keywordHits: ["pricing"] } } as unknown as Change;

describe("card trace", () => {
  it("starts from what plain code saw", () => {
    const t = startTrace(c);
    expect(t).toMatchObject({ prescore: 0.7, changedLines: 3 });
    expect(t.signals).toEqual(["1 price change", "keywords: pricing"]);
  });
  it("says who did what, with batching, caching and rules paths", () => {
    const t = { ...startTrace(c), triage: stepFrom(meta, false, 4), analyze: stepFrom({ ...meta, cached: true }, false), quotes: { verified: 3, total: 3 } };
    const s = describeTrace(t).join("\n");
    expect(s).toContain("in one call with 3 other changes");
    expect(s).toContain("recorded answer");
    expect(s).toContain("3 of 3 quotes found word for word");
    const r = describeTrace({ ...startTrace(c), analyze: stepFrom({ ...meta, provider: "rules", model: "rules" }, true) }).join("\n");
    expect(r).toContain("plain rules (no model answered)");
  });
});
