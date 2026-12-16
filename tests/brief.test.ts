import { describe, it, expect } from "vitest";
import { buildBriefMarkdown } from "@/lib/brief/markdown";
import type { Change, FounderProfile, Opportunity } from "@/lib/types";

describe("brief markdown", () => {
  it("includes quotes with verification state, hypotheses, opportunities and never leaves 'undefined'", () => {
    const change = { id: "c", rivalId: "r", toAt: "2025-03-02T00:00:00Z", analysis: { summary: "Pro price rose 20%", verifiedQuoteCount: 1, evidence: [{ quote: "Pro $24 /month", side: "after", verified: true }, { quote: "made up", side: "after", verified: false }], hypotheses: [{ label: "Price test", explanation: "e", tripwires: [{ description: "Price reverts" }] }], implications: [], questionsForFounder: [], model: "m" }, evidenceUrlAfter: "https://web.archive.org/x" } as unknown as Change;
    const opp = { id: "o", title: "Pitch Night", kind: "pitch_competition", url: "https://e.com", mode: "in_person", locationText: "Paris", deadlineAt: "2026-12-30T00:00:00Z", estHours: 10 } as Opportunity;
    const md = buildBriefMarkdown({ profile: { startupName: "Acme" } as FounderProfile, changes: [change], rivalName: () => "Cursor", opps: [opp], goItems: [], filtered: 7, now: new Date("2026-12-16") });
    expect(md).toContain("# Vigie brief · Acme · 2026-12-16");
    expect(md).toContain("7 items were filtered out");
    expect(md).toContain("“Pro $24 /month” (verified on the after page)");
    expect(md).toContain("“made up” (NOT verified)");
    expect(md).toContain("Watching for: Price reverts");
    expect(md).toContain("[Pitch Night](https://e.com)");
    expect(md).not.toContain("undefined");
  });
});
