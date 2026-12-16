import { describe, it, expect } from "vitest";
import type { Belief, Change, Hypothesis, Tripwire } from "@/lib/types";
import { evaluateTripwires, validateTripwire, hypothesisStatus } from "@/lib/rivals/tripwires";
import { brier, calibrationBuckets, resolveBelief } from "@/lib/rivals/calibration";
import { libraryKey, libraryHypotheses, buildIcpTerms } from "@/lib/rivals/hypothesisLibrary";

const T0 = "2025-06-01T00:00:00Z";
const wk = (n: number) => new Date(Date.parse(T0) + n * 7 * 86_400_000).toISOString();
const change = (o: Partial<Change> & { id: string; toAt: string }): Change => ({
  rivalId: "r1", sourceId: "s1", sourceType: "pricing", fromAt: T0, hunks: [], signals: { priceChanges: [], planChanges: [], keywordHits: [] },
  prescore: 5, status: "surfaced", ...o,
});
const tw = (o: Partial<Tripwire> & Pick<Tripwire, "type" | "params">): Tripwire => ({
  id: "tw1", hypothesisId: "h1", rivalId: "r1", windowDays: 60, description: "d", createdAt: T0, status: "armed", ...o,
});
const NOW = new Date(wk(3));

describe("tripwire evaluation", () => {
  it("price_change fires on a later increase, not before arming, not for other rivals", () => {
    const up = change({ id: "c2", toAt: wk(2), signals: { priceChanges: [{ plan: "Pro", kind: "changed", pct: 20, from: { amount: 20 } as never, to: { amount: 24 } as never }], planChanges: [], keywordHits: [] } });
    const before = change({ id: "c0", toAt: "2025-05-20T00:00:00Z", signals: up.signals });
    const other = change({ id: "cx", toAt: wk(1), rivalId: "r2", signals: up.signals });
    const t = tw({ type: "price_change", params: { direction: "up" } });
    expect(evaluateTripwires([t], [before, other], NOW).fired).toEqual([]);
    expect(evaluateTripwires([t], [before, other, up], NOW).fired).toEqual([{ tripwireId: "tw1", changeId: "c2" }]);
    expect(evaluateTripwires([tw({ type: "price_change", params: { direction: "down" } })], [up], NOW).fired).toEqual([]);
    expect(evaluateTripwires([tw({ type: "price_change", params: { direction: "up", minPct: 50 } })], [up], NOW).fired).toEqual([]);
  });
  it("plan_change fires on added plan only when asked", () => {
    const c = change({ id: "c", toAt: wk(1), signals: { priceChanges: [{ plan: "Ultra", kind: "added" }], planChanges: ["Ultra"], keywordHits: [] } });
    expect(evaluateTripwires([tw({ type: "plan_change", params: { change: "added" } })], [c], NOW).fired).toHaveLength(1);
    expect(evaluateTripwires([tw({ type: "plan_change", params: { change: "removed" } })], [c], NOW).fired).toHaveLength(0);
  });
  it("job_signal accumulates across changes and fires on the crossing change", () => {
    const j = (id: string, n: number, w: number) => change({ id, toAt: wk(w), sourceType: "jobs", signals: { priceChanges: [], planChanges: [], keywordHits: [], jobDelta: { added: [], removed: [], byFunction: { enterprise: n }, newCountries: [] } } });
    const r = evaluateTripwires([tw({ type: "job_signal", params: { function: "enterprise", minCount: 3 } })], [j("a", 1, 1), j("b", 2, 2)], NOW);
    expect(r.fired).toEqual([{ tripwireId: "tw1", changeId: "b" }]);
    expect(evaluateTripwires([tw({ type: "job_signal", params: { function: "enterprise", minCount: 4 } })], [j("a", 1, 1), j("b", 2, 2)], NOW).fired).toEqual([]);
  });
  it("keyword fires on added lines with word boundaries", () => {
    const c = (txt: string) => change({ id: "k", toAt: wk(1), hunks: [{ before: [], after: [txt], contextBefore: [], contextAfter: [] }] });
    const t = tw({ type: "keyword", params: { pattern: "SSO|SOC 2" } });
    expect(evaluateTripwires([t], [c("Now with SSO support")], NOW).fired).toHaveLength(1);
    expect(evaluateTripwires([t], [c("Our sso-like thing")], NOW).fired).toHaveLength(1); // hyphen is a boundary
    expect(evaluateTripwires([t], [c("A lasso tool")], NOW).fired).toHaveLength(0);
  });
  it("page_revert fires when later change restores the original lines (>=80%)", () => {
    const origin = change({ id: "o", toAt: wk(0.5), hunks: [{ before: ["Pro $20", "Free"], after: ["Pro $24", "Free"], contextBefore: [], contextAfter: [] }] });
    const revert = change({ id: "rv", toAt: wk(2), hunks: [{ before: ["Pro $24"], after: ["Pro $20", "Free"], contextBefore: [], contextAfter: [] }] });
    const t = tw({ type: "page_revert", params: {}, createdAt: wk(0.5) });
    const origins = new Map([["h1", origin]]);
    expect(evaluateTripwires([t], [origin, revert], NOW, origins).fired).toEqual([{ tripwireId: "tw1", changeId: "rv" }]);
    expect(evaluateTripwires([t], [origin], NOW, origins).fired).toEqual([]);
  });
  it("expires after the window; manual never fires", () => {
    const late = new Date(wk(20));
    expect(evaluateTripwires([tw({ type: "keyword", params: { pattern: "sso" }, windowDays: 30 })], [], late).expired).toEqual(["tw1"]);
    const m = evaluateTripwires([tw({ type: "manual", params: { question: "?" } })], [change({ id: "c", toAt: wk(1) })], late);
    expect(m.fired).toEqual([]);
  });
  it("a change outside the window does not fire", () => {
    const c = change({ id: "c", toAt: wk(12), hunks: [{ before: [], after: ["SSO"], contextBefore: [], contextAfter: [] }] });
    expect(evaluateTripwires([tw({ type: "keyword", params: { pattern: "SSO" }, windowDays: 30 })], [c], new Date(wk(13))).fired).toEqual([]);
  });
});

describe("validateTripwire", () => {
  it("normalises and rejects bad specs", () => {
    expect(validateTripwire({ type: "job_signal", params: { function: "Enterprise", minCount: 2 }, windowDays: 500, description: "x" })).toMatchObject({ params: { function: "enterprise", minCount: 2 }, windowDays: 120 });
    expect(validateTripwire({ type: "job_signal", params: { function: "wizard", minCount: 2 }, windowDays: 30, description: "x" })).toBeNull();
    expect(validateTripwire({ type: "keyword", params: { pattern: " sso | |a" }, windowDays: 30, description: "x" })?.params.pattern).toBe("sso");
    expect(validateTripwire({ type: "keyword", params: { pattern: "" }, windowDays: 30, description: "x" })).toBeNull();
    expect(validateTripwire({ type: "price_change", params: { direction: "sideways" }, windowDays: 2, description: "" })).toMatchObject({ params: { direction: "any" }, windowDays: 7 });
    expect(validateTripwire({ type: "nope", params: {}, windowDays: 30, description: "x" })).toBeNull();
    expect(validateTripwire({ type: "manual", params: {}, windowDays: 30, description: "x" })?.params.question).toBeTruthy();
  });
});

describe("hypothesis status, calibration, library", () => {
  const h = (id: string, ...st: Tripwire["status"][]): Hypothesis => ({ id, changeId: "c", rivalId: "r1", label: id, explanation: "", source: "ai", tripwires: st.map((s, i) => tw({ id: `${id}${i}`, hypothesisId: id, type: "manual", params: {}, status: s })) });
  it("status transitions", () => {
    const a = h("a", "fired"), b = h("b", "armed"), c = h("c", "expired");
    expect(hypothesisStatus(a, [a, b, c])).toBe("supported");
    expect(hypothesisStatus(b, [a, b, c])).toBe("weakened");
    expect(hypothesisStatus(c, [b, c])).toBe("expired");
    expect(hypothesisStatus(b, [b, c])).toBe("open");
  });
  const belief = (conf: number, outcome?: 0 | 1): Belief => ({ id: String(Math.random()), changeId: "c", hypothesisId: "a", confidence: conf, createdAt: T0, outcome });
  it("brier needs >=3 resolved calls and computes the mean squared error", () => {
    expect(brier([belief(0.7, 1), belief(0.7, 0)])).toBeNull();
    expect(brier([belief(0.8, 1), belief(0.6, 0), belief(0.9, 1), belief(0.7)])).toEqual({ score: Math.round(((0.04 + 0.36 + 0.01) / 3) * 1000) / 1000, n: 3 });
  });
  it("buckets and belief resolution", () => {
    const b = calibrationBuckets([belief(0.55, 1), belief(0.65, 0), belief(0.9, 1)]);
    expect(b.map((x) => x.n)).toEqual([1, 1, 0, 1]);
    expect(resolveBelief(belief(0.6), "a")).toBe(1);
    expect(resolveBelief(belief(0.6), "b")).toBe(0);
    expect(resolveBelief({ ...belief(0.6), hypothesisId: "custom" }, "a")).toBeUndefined();
  });
  it("library mapping and icp terms", () => {
    expect(libraryKey("pricing", [{ plan: "Pro", kind: "changed", pct: 20 }])).toBe("pricing_up");
    expect(libraryKey("pricing", [{ plan: "Pro", kind: "changed", pct: -20 }])).toBe("pricing_down");
    expect(libraryKey("partnership")).toBe("other");
    const hs = libraryHypotheses("feature", "devtools|ai");
    expect(hs).toHaveLength(3);
    expect(JSON.stringify(hs)).toContain("devtools|ai");
    expect(JSON.stringify(hs)).not.toContain("{icpTerms}");
    expect(buildIcpTerms(["ai", "devtools"], "fintech startups using GitHub").split("|").slice(0, 2)).toEqual(["ai", "devtools"]);
  });
});
