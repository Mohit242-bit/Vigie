import { describe, it, expect } from "vitest";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile, Opportunity } from "@/lib/types";
import { scoreOpportunity, rankOpportunities, pickNeedsYou, urgencyScore } from "@/lib/opportunities/rank";
import { estimateHours, budgetCheck, hoursInMonth } from "@/lib/opportunities/budget";
import { checkEligibility } from "@/lib/opportunities/eligibility";
import { buildIcs } from "@/lib/opportunities/ics";
import { normalizeOpportunities } from "@/lib/opportunities/normalize.server";

const NOW = new Date("2026-12-16T00:00:00Z");
const profile = demo.profile as FounderProfile;
const opp = (o: Partial<Opportunity>): Opportunity => ({ id: "x", source: "demo", kind: "pitch_competition", title: "T", url: "u", mode: "in_person", themes: [], flags: [], status: "new", ...o });
const BLR = { lat: 12.9716, lon: 77.5946 };

describe("location score tiers", () => {
  const s = (o: Partial<Opportunity>) => scoreOpportunity(opp(o), profile, NOW).loc;
  it("online", () => expect(s({ mode: "online" })).toBe(0.7));
  it("online not accepted", () => expect(scoreOpportunity(opp({ mode: "online" }), { ...profile, acceptOnline: false }, NOW).loc).toBe(0.1));
  it("<=30km", () => expect(s({ ...BLR, state: "Karnataka", countryCode: "IN" })).toBe(1));
  it("<=150km", () => expect(s({ lat: 12.2958, lon: 76.6394, state: "Karnataka", countryCode: "IN" })).toBe(0.9)); // Mysuru ~126km
  it("same state beyond 150km", () => expect(s({ lat: 15.3173, lon: 75.7139, state: "Karnataka", countryCode: "IN" })).toBe(0.8)); // Hubballi ~ 340km
  it("<=500km other state", () => expect(s({ lat: 13.0827, lon: 80.2707, state: "Tamil Nadu", countryCode: "IN" })).toBe(0.6)); // Chennai ~290km
  it("same country far", () => expect(s({ lat: 28.6139, lon: 77.209, state: "Delhi", countryCode: "IN" })).toBe(0.45));
  it("abroad", () => expect(s({ lat: 48.8566, lon: 2.3522, state: "Île-de-France", countryCode: "FR" })).toBe(0.15));
  it("unknown location", () => {
    expect(s({ countryCode: "IN" })).toBe(0.45);
    expect(s({})).toBe(0.35);
  });
  it("hybrid is at least as good as online", () => expect(s({ mode: "hybrid", lat: 48.8566, lon: 2.3522, countryCode: "FR" })).toBe(0.7));
});

describe("ranking", () => {
  it("urgency buckets", () => {
    const d = (days: number) => urgencyScore(opp({ deadlineAt: new Date(NOW.getTime() + days * 86400000).toISOString() }), NOW);
    expect([d(0.5), d(3), d(10), d(30), d(100)]).toEqual([0.2, 1, 0.8, 0.5, 0.3]);
    expect(urgencyScore(opp({}), NOW)).toBe(0.3);
  });
  it("nearby pitch event outranks far hackathon for raise_money", () => {
    const near = opp({ id: "near", ...BLR, state: "Karnataka", countryCode: "IN", deadlineAt: "2026-12-22T00:00:00Z", title: "Bengaluru Startup Pitch Night", registrations: 300 });
    const far = opp({ id: "far", kind: "hackathon", lat: 37.77, lon: -122.4, countryCode: "US", deadlineAt: "2026-12-22T00:00:00Z", title: "Some Hackathon", registrations: 300 });
    const r = rankOpportunities([far, near], profile, NOW);
    expect(r[0].id).toBe("near");
  });
  it("preset changes type weights", () => {
    const h = opp({ kind: "hackathon", mode: "online" });
    expect(scoreOpportunity(h, { ...profile, goalPreset: "build_credibility" }, NOW).fit).toBeGreaterThan(scoreOpportunity(h, { ...profile, goalPreset: "raise_money" }, NOW).fit);
  });
  it("tier A organizer gets quality 1.0; paid events are penalised", () => {
    expect(scoreOpportunity(opp({ organizer: "Major League Hacking" }), profile, NOW).quality).toBe(1);
    expect(scoreOpportunity(opp({ isPaid: true }), profile, NOW).costPenalty).toBe(0.1);
  });
  it("theme overlap uses synonyms (AI ↔ Machine Learning/AI)", () => {
    const a = scoreOpportunity(opp({ themes: ["Machine Learning/AI"] }), profile, NOW).fit;
    const b = scoreOpportunity(opp({ themes: ["Gaming"] }), profile, NOW).fit;
    expect(a).toBeGreaterThan(b);
  });
  it("ties break deterministically by deadline then id", () => {
    const a = opp({ id: "b", deadlineAt: "2027-06-01T00:00:00Z" }), b = opp({ id: "a", deadlineAt: "2027-06-01T00:00:00Z" });
    expect(rankOpportunities([a, b], profile, NOW).map((o) => o.id)).toEqual(["a", "b"]);
  });
  it("needs-you picks top 5 above threshold, skipping decided", () => {
    const items = Array.from({ length: 8 }, (_, i) => opp({ id: `o${i}`, ...BLR, state: "Karnataka", countryCode: "IN", title: "Pitch", kind: "pitch_competition", deadlineAt: "2026-12-22T00:00:00Z", registrations: 500 }));
    const ranked = rankOpportunities(items, profile, NOW);
    expect(pickNeedsYou(ranked, new Set(["o0"])).map((o) => o.id)).not.toContain("o0");
    expect(pickNeedsYou(ranked, new Set())).toHaveLength(5);
  });
});

describe("budget", () => {
  it("hours include travel (cap 12h)", () => {
    expect(estimateHours(opp({ kind: "meetup", mode: "online" }))).toBe(3);
    expect(estimateHours(opp({ kind: "meetup", score: { distanceKm: 100 } as never }))).toBe(7);
    expect(estimateHours(opp({ kind: "conference", score: { distanceKm: 5000 } as never }))).toBe(20);
    expect(estimateHours(opp({ kind: "hackathon", mode: "online" }))).toBe(20);
  });
  it("detects over-budget and offers droppable items", () => {
    const go = [opp({ id: "a", startAt: "2026-12-20T00:00:00Z", estHours: 6 }), opp({ id: "b", startAt: "2026-12-25T00:00:00Z", estHours: 4 })];
    const c = opp({ id: "c", startAt: "2026-12-28T00:00:00Z", estHours: 5 });
    const r = budgetCheck(go, c, 12);
    expect(r).toMatchObject({ month: "2026-12", total: 15, over: 3, overBudget: true, daysLost: 0 });
    expect(r.droppable.map((o) => o.id)).toEqual(["a", "b"]);
    expect(budgetCheck(go, c, 20).overBudget).toBe(false);
    expect(hoursInMonth(go, "2027-01")).toBe(0);
  });
});

describe("eligibility", () => {
  it("hard filters", () => {
    expect(checkEligibility(opp({ deadlineAt: "2026-12-16T10:00:00Z" }), NOW).reason).toBe("deadline passed or too close");
    expect(checkEligibility(opp({ flags: ["invite_only"] }), NOW).reason).toBe("invite only");
    expect(checkEligibility(opp({ startAt: "2027-09-01T00:00:00Z" }), NOW).reason).toBe("too far in the future");
    expect(checkEligibility(opp({ endAt: "2026-11-01T00:00:00Z" }), NOW).reason).toBe("already ended");
    expect(checkEligibility(opp({ deadlineAt: "2026-12-30T00:00:00Z", lat: 1, lon: 1 }), NOW).rejected).toBe(false);
  });
  it("soft flags never reject", () => {
    const r = checkEligibility(opp({ title: "Students only Pitch", flags: ["women_only"], deadlineAt: "2026-12-30T00:00:00Z" }), NOW);
    expect(r.rejected).toBe(false);
    expect(r.flags).toEqual(expect.arrayContaining(["women_only", "student_only", "location_unknown"]));
  });
});

describe("ics + normalize", () => {
  it("builds events and deadline events", () => {
    const ics = buildIcs([opp({ title: "Pitch Night", startAt: "2026-12-20T13:00:00Z", endAt: "2026-12-20T16:00:00Z", deadlineAt: "2026-12-18T00:00:00Z", url: "https://x.y" })]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Pitch Night");
    expect(ics).toContain("SUMMARY:Deadline: Pitch Night");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(buildIcs([])).toBe("");
  });
  it("normalize resolves geo and dedupes", () => {
    const a = opp({ id: "1", title: "Same Event", city: "Bangalore", countryCode: "IN", startAt: "2026-12-20T00:00:00Z" });
    const b = opp({ id: "2", title: "same  event", startAt: "2026-12-20T09:00:00Z" });
    const out = normalizeOpportunities([a, b]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ state: "Karnataka" });
    expect(out[0].lat).toBeCloseTo(12.97, 1);
    expect(normalizeOpportunities([opp({ mode: "online", lat: 5, lon: 5 })])[0].lat).toBeUndefined();
  });
});
