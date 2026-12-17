import { describe, expect, it } from "vitest";
import { battlecardMarkdown, buildBattlecard, pricesToday } from "@/lib/rivals/battlecard";
import type { Change, Snapshot, Source, Tripwire } from "@/lib/types";

const PRICING = ["Pricing", "Free", "$0 per seat / month", "Plus", "$10 per seat / month", "Business Recommended", "$20 per seat / month", "Custom forms", "Enterprise", "Custom pricing", "Customer requests"];

describe("rival battlecard", () => {
  it("lists each plan once, from a line on the page, and skips features that only look like prices", () => {
    const p = pricesToday(PRICING);
    expect(p.map((x) => `${x.plan}: ${x.price}`)).toEqual(["Free: free", "Plus: $10/mo per seat", "Business: $20/mo per seat", "Enterprise: custom pricing"]);
    for (const x of p) expect(PRICING).toContain(x.line);
  });
  it("collects moves, hiring, calls and armed tripwires for one rival", () => {
    const sources: Source[] = [
      { id: "s1", rivalId: "r1", type: "pricing", url: "https://x.test/pricing", engine: "builtin", enabled: true, status: "ok" },
      { id: "s2", rivalId: "r1", type: "jobs", url: "https://x.test/careers", engine: "builtin", ats: { kind: "ashby", slug: "x" }, enabled: true, status: "ok" },
      { id: "s3", rivalId: "r2", type: "pricing", url: "https://y.test/pricing", engine: "builtin", enabled: true, status: "ok" },
    ];
    const snap = (id: string, sourceId: string, lines: string[]): Snapshot => ({ id, sourceId, fetchedAt: "2026-12-17T10:00:00Z", hash: id, lines, valid: true });
    const latest = new Map([["s1", snap("a", "s1", PRICING)], ["s2", snap("b", "s2", ["Engineer | Remote", "Designer | Paris"])]]);
    const base = { sourceId: "s9", sourceType: "changelog" as const, fromAt: "2026-11-17T00:00:00Z", hunks: [], signals: { priceChanges: [], planChanges: [], keywordHits: [] }, prescore: 5 };
    const changes: Change[] = [
      { ...base, id: "c1", rivalId: "r1", toAt: "2026-12-17T10:00:00Z", status: "decided", basis: "dated_entries", entries: [{ date: "2026-12-16", title: "Custom Blocks" }, { date: "2026-12-01", title: "Notetaker" }] },
      { ...base, id: "c2", rivalId: "r1", toAt: "2026-12-10T10:00:00Z", status: "rule_rejected" },
      { ...base, id: "c3", rivalId: "r2", toAt: "2026-12-12T10:00:00Z", status: "surfaced" },
    ];
    const tw = (id: string, rivalId: string, status: Tripwire["status"], type: Tripwire["type"] = "keyword"): Tripwire => ({ id, hypothesisId: "h", rivalId, type, params: {}, windowDays: 30, description: `watch ${id}`, createdAt: "2026-12-17T10:00:00Z", status });
    const b = buildBattlecard({
      rival: { id: "r1", name: "Xco", domain: "x.test" }, sources, latest, changes,
      decisions: [{ itemId: "c1", choice: "watch" }, { itemId: "c3", choice: "act" }],
      beliefs: [{ id: "b1", changeId: "c1", hypothesisId: "h", confidence: 0.6, createdAt: "2026-12-17T10:00:00Z", outcome: 1 }],
      tripwires: [tw("t1", "r1", "armed"), tw("t2", "r1", "fired"), tw("t3", "r1", "armed", "manual"), tw("t4", "r2", "armed")],
    });
    expect(b.shipped).toEqual([{ date: "2026-12-16", text: "Custom Blocks" }, { date: "2026-12-01", text: "Notetaker" }]);
    expect(b.roles).toBe(2);
    expect(b.calls).toEqual({ decided: 1, settled: 1, held: 1 });
    expect(b.tripwires.map((t) => t.text)).toEqual(["watch t1"]);
    expect(b.pages.map((p) => [p.type, p.board])).toEqual([["pricing", false], ["jobs", true]]);
    const md = battlecardMarkdown(b);
    expect(md).toContain("# Xco (x.test)");
    expect(md).toContain('- **Plus**: $10/mo per seat. On the page: "$10 per seat / month"');
    expect(md).toContain("- 2026-12-16: Custom Blocks");
    expect(md).toContain("explanations are hypotheses, not facts");
  });
});

describe("battlecard on French pricing pages", () => {
  it("shows a line with two amounts as written instead of guessing one", () => {
    const p = pricesToday(["Tarifs", "Plus", "*108 € HT pour un an, ou 12 € HT par mois", "Pro", "29 € HT par mois"]);
    expect(p).toEqual([
      { plan: "Plus", price: "", line: "*108 € HT pour un an, ou 12 € HT par mois" },
      { plan: "Pro", price: "€29/mo", line: "29 € HT par mois" },
    ]);
  });
});

describe("battlecard keeps plan cards, not FAQ prose", () => {
  it("drops question-shaped plans and long answers, and trims 'From'", () => {
    const p = pricesToday(["Pricing", "Growth", "$49 / month", "Growth From $49 / month Start for free", "Is Loops free?", "Yes. The free plan includes unlimited contacts and up to 4,000 total emails to your first 1,000 contacts in any rolling 30-day window, for $0."]);
    expect(p.map((x) => `${x.plan}: ${x.price}`)).toEqual(["Growth: $49/mo"]);
  });
});

describe("battlecard skips add-on sentences", () => {
  it("drops a long sentence that carries prices", () => {
    const p = pricesToday(["Pricing", "Plus", "$10 per seat / month", "Basic", "Connect a custom domain to your Site and remove Notion branding for $8/month/domain paid annually, or $10/month per domain paid monthly."]);
    expect(p.map((x) => x.plan)).toEqual(["Plus"]);
  });
});
