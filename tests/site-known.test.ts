import { describe, it, expect } from "vitest";
import { PROMPTS } from "@/lib/llm/prompt";
import { rulesFor } from "@/lib/llm/rules";
import { INPUT_SCHEMAS, OUTPUT_SCHEMAS } from "@/lib/llm/schemas";

describe("a founder's site that turns readers away", () => {
  const p = PROMPTS.siteKnown;
  it("asks what the model knows, and to say so when it does not", () => {
    expect(p.system).toContain('{"known":false}');
    expect(p.system).toContain("Never guess from the words in the domain name");
    expect(p.system).toContain("Never output URLs");
    expect(p.buildUser({ domain: "leetcode.com" })).toContain("leetcode.com");
  });
  it("rules know nothing: the founder fills in the profile", () => expect(rulesFor("siteKnown", { domain: "x.com" })).toEqual({ known: false }));
  it("caps what the model writes and refuses long input", () => {
    const out = OUTPUT_SCHEMAS.siteKnown.parse({ known: true, startupName: "A".repeat(200), oneLiner: "b".repeat(900), sectorTags: ["c".repeat(80)], icpText: "d".repeat(500) });
    expect([out.startupName?.length, out.oneLiner?.length, out.sectorTags?.[0].length, out.icpText?.length]).toEqual([80, 300, 30, 240]);
    expect(OUTPUT_SCHEMAS.siteKnown.parse({ known: false })).toEqual({ known: false });
    expect(INPUT_SCHEMAS.siteKnown.safeParse({ domain: "x".repeat(201) }).success).toBe(false);
  });
});
