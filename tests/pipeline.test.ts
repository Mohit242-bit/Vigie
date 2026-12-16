import { describe, it, expect } from "vitest";
import { makeChange, mergeTriage, triageInputFor, buildAnalysis, signalsText, categoryHint, analyzeInputFor } from "@/lib/rivals/pipeline";
import { extractLines } from "@/lib/engine/extract";
import { rulesAnalyze } from "@/lib/llm/rules";
import { OUTPUT_SCHEMAS } from "@/lib/llm/schemas";
import { mapGreenhouse } from "@/lib/engine/jobs";
import { sha256Hex } from "@/lib/hash";

const page = (pro: string, extra = "") => extractLines(`<body><main><h1>Pricing</h1><div><h3>Hobby</h3><p>Free</p></div><div><h3>Pro</h3><p>${pro}</p><p>Everything in Hobby and unlimited agent requests, with extended limits for all your projects.</p></div><div><h3>Teams</h3><p>$40 /month</p></div>${extra}<p>Enterprise: contact sales for custom plans and security reviews for large organisations.</p></main></body>`);
const snap = async (lines: string[], at: string) => ({ lines, hash: await sha256Hex(lines.join("\n")), at, viewUrl: `https://web.archive.org/web/${at}/x` });
const founder = { startupName: "CodePilot", oneLiner: "AI code review", sectorTags: ["ai", "devtools"], icpText: "seed devtools" };

describe("makeChange", () => {
  it("price increase → high prescore, surfaced candidate with verified signals", async () => {
    const a = await snap(page("$20 /month"), "2025-06-01T00:00:00Z"), b = await snap(page("$24 /month"), "2025-06-08T00:00:00Z");
    const c = (await makeChange({ source: { id: "s1", type: "pricing" }, rivalId: "r1", prev: a, next: b }))!;
    expect(c.status).toBe("new");
    expect(c.prescore).toBeGreaterThanOrEqual(7);
    expect(c.signals.priceChanges).toMatchObject([{ plan: "Pro", kind: "changed", pct: 20 }]);
    expect(signalsText(c)).toContain("Pro: $20/mo → $24/mo (+20%)");
    expect(categoryHint(c)).toBe("pricing");
    expect(c.id).toMatch(/^ch_/);
  });
  it("no change → null; identical hashes never produce a change", async () => {
    const a = await snap(page("$20 /month"), "2025-06-01T00:00:00Z");
    expect(await makeChange({ source: { id: "s1", type: "pricing" }, rivalId: "r1", prev: a, next: a })).toBeNull();
  });
  it("typo-level edit is rule-rejected with a reason", async () => {
    const a = await snap(page("$20 /month", "<p>Our platfrom helps teams ship software faster every single week.</p>"), "2025-06-01T00:00:00Z");
    const b = await snap(page("$20 /month", "<p>Our platform helps teams ship software faster every single week.</p>"), "2025-06-08T00:00:00Z");
    const c = (await makeChange({ source: { id: "s1", type: "blog" }, rivalId: "r1", prev: a, next: b }))!;
    expect(c.status).toBe("rule_rejected");
    expect(c.rejectReason).toBe("minor wording change");
  });
  it("currency variant is rejected as locale noise", async () => {
    const a = await snap(page("$20 /month"), "2025-06-01T00:00:00Z");
    const b = await snap(page("€18 /month").map((l) => l.replace("$40", "€36")), "2025-06-08T00:00:00Z");
    const c = (await makeChange({ source: { id: "s1", type: "pricing" }, rivalId: "r1", prev: a, next: b }))!;
    expect(c.signals.priceChanges.map((p) => p.kind)).toEqual(["currency_variant"]);
    expect(c.status).toBe("rule_rejected");
  });
  it("jobs: delta change with function counts", async () => {
    const mk = (ids: [number, string, string][]) => mapGreenhouse({ jobs: ids.map(([id, title, loc]) => ({ id, title, location: { name: loc } })) });
    const prev = mk([[1, "Backend Engineer", "Paris, France"]]), next = mk([[1, "Backend Engineer", "Paris, France"], [2, "Enterprise Account Executive", "Berlin, Germany"], [3, "Sales Director", "Berlin, Germany"], [4, "Account Executive", "Berlin, Germany"]]);
    const a = await snap(["1"], "2025-06-01T00:00:00Z"), b = await snap(["1", "2"], "2025-06-08T00:00:00Z");
    const c = (await makeChange({ source: { id: "j1", type: "jobs" }, rivalId: "r1", prev: a, next: b, prevJobs: prev, nextJobs: next }))!;
    expect(c.signals.jobDelta?.byFunction).toMatchObject({ enterprise: 1, leadership: 1, sales: 1 });
    expect(c.signals.jobDelta?.newCountries).toEqual(["DE"]);
    expect(categoryHint(c)).toBe("hiring");
    expect(c.status).toBe("new");
  });
});

describe("triage merge", () => {
  it("drops unknown ids, fails open on missing ids, applies ignores", async () => {
    const mk = async (n: number) => (await makeChange({ source: { id: `s${n}`, type: "pricing" }, rivalId: "r1", prev: await snap(page("$20 /month"), "2025-06-01T00:00:00Z"), next: await snap(page(`$${20 + n} /month`), "2025-06-08T00:00:00Z") }))!;
    const changes = [await mk(1), await mk(2), await mk(3)];
    const { input, aliases } = triageInputFor(changes, founder, () => "Cursor", ["Cursor"]);
    expect(input.changes.map((c) => c.alias)).toEqual(["C1", "C2", "C3"]);
    const out = { results: [
      { id: "C1", decision: "ignore" as const, category: "other" as const, reason: "cosmetic", confidence: 0.9 },
      { id: "C2", decision: "surface" as const, category: "pricing" as const, reason: "price up", confidence: 0.8 },
      { id: "C9", decision: "ignore" as const, category: "other" as const, reason: "ghost", confidence: 0.9 },
    ] };
    const merged = mergeTriage(changes, aliases, out, "m");
    expect(merged.map((c) => c.status)).toEqual(["ai_rejected", "surfaced", "surfaced"]);
    expect(merged[0].rejectReason).toBe("cosmetic");
    expect(merged[2].triage).toMatchObject({ reason: "not triaged, shown to be safe", model: "none" });
    expect(mergeTriage(changes, aliases, null, "m").every((c) => c.status === "surfaced")).toBe(true);
  });
});

describe("buildAnalysis", () => {
  async function base() {
    const c = (await makeChange({ source: { id: "s1", type: "pricing" }, rivalId: "r1", prev: await snap(page("$20 /month"), "2025-06-01T00:00:00Z"), next: await snap(page("$24 /month"), "2025-06-08T00:00:00Z") }))!;
    return { ...c, status: "surfaced" as const, triage: { decision: "surface" as const, category: "pricing" as const, reason: "x", confidence: 1, model: "m" } };
  }
  const spec = (label: string) => ({ label, explanation: "e", tripwires: [{ type: "keyword" as const, params: { pattern: "sso|enterprise" }, windowDays: 60, description: "SSO appears" }] });
  it("verifies quotes (fixing sides), keeps AI hypotheses, tops up from library", async () => {
    const c = await base();
    const out = { summary: "Pro price rose", evidence: [{ quote: "$24", side: "before" as const }, { quote: "Pro includes a unicorn", side: "after" as const }], hypotheses: [spec("Moving upmarket"), spec("Price test")], implications: [], questionsForFounder: [], insufficientEvidence: false };
    const a = buildAnalysis(c, out, "gpt", "ai|devtools", "2025-06-08T00:00:00Z");
    expect(a.evidence.map((e) => [e.verified, e.side])).toEqual([[false, "before"], [false, "after"]]); // "$24" is a fragment of a line → too short to verify
    expect(a.verifiedQuoteCount).toBe(0);
    expect(a.hypotheses.every((h) => h.source === "library")).toBe(true); // unverified → library
  });
  it("verifies a whole price line although it is short, on the side where it really is", async () => {
    const c = await base();
    const out = { summary: "Pro price rose", evidence: [{ quote: "$24 /month", side: "before" as const }], hypotheses: [spec("Moving upmarket")], implications: [], questionsForFounder: [], insufficientEvidence: false };
    const a = buildAnalysis(c, out, "gpt", "ai|devtools", "2025-06-08T00:00:00Z");
    expect(a.evidence[0]).toMatchObject({ verified: true, side: "after" });
    expect(a.hypotheses[0].source).toBe("ai");
  });
  it("keeps AI hypotheses when at least one quote verifies; wrong side is corrected", async () => {
    const c0 = await base();
    const c = { ...c0, hunks: [{ before: ["Old pricing line that is long enough"], after: ["Brand new enterprise line that is long enough"], contextBefore: [], contextAfter: [] }] };
    const out = { summary: "s", evidence: [{ quote: "Brand new enterprise line that is long enough", side: "before" as const }], hypotheses: [spec("A"), spec("B"), spec("C")], implications: ["i"], questionsForFounder: [], insufficientEvidence: false };
    const a = buildAnalysis(c, out, "gpt", "ai", "2025-06-08T00:00:00Z");
    expect(a.evidence[0]).toMatchObject({ verified: true, side: "after" });
    expect(a.hypotheses.map((h) => h.source)).toEqual(["ai", "ai", "ai"]);
    expect(a.hypotheses[0].tripwires[0]).toMatchObject({ status: "armed", createdAt: "2025-06-08T00:00:00Z", rivalId: "r1" });
    expect(a.hypotheses[0].tripwires[0].hypothesisId).toBe(a.hypotheses[0].id);
  });
  it("tops up to 2 hypotheses and adds a manual tripwire when all are invalid", async () => {
    const c = await base();
    const bad = { label: "Only one", explanation: "e", tripwires: [{ type: "job_signal" as const, params: { function: "wizard", minCount: 1 }, windowDays: 30, description: "bad" }] };
    const out = { summary: "s", evidence: [{ quote: "Everything in Hobby and unlimited agent requests", side: "after" as const }], hypotheses: [bad, spec("Second")], implications: [], questionsForFounder: [], insufficientEvidence: false };
    const a = buildAnalysis(c, out, "gpt", "ai", "2025-06-08T00:00:00Z");
    expect(a.hypotheses[0].tripwires[0].type).toBe("manual");
    expect(a.hypotheses.length).toBeGreaterThanOrEqual(2);
  });
  it("rules-only analysis is schema-valid and verifies by construction", async () => {
    const c = await base();
    const input = analyzeInputFor(c, founder, "Cursor", [], "ai|devtools");
    const out = rulesAnalyze(input);
    expect(OUTPUT_SCHEMAS.analyze.safeParse(out).success).toBe(true);
    const a = buildAnalysis(c, out, "rules", "ai|devtools", c.toAt);
    expect(a.verifiedQuoteCount).toBe(a.evidence.length);
    expect(a.hypotheses.length).toBeGreaterThanOrEqual(2);
  });
});
