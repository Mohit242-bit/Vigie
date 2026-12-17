import { describe, expect, it } from "vitest";
import { datedEntries, headingDate, recentBaseline } from "@/lib/engine/entries";
import { makeChange } from "@/lib/rivals/pipeline";

const NOW = new Date("2026-12-17T10:00:00Z");
// A changelog the way extractLines gives it: dated headings, entries, an old sentence that mentions a date, a footer.
const PAGE = [
  "Changelog",
  "December 16, 2026",
  "Now in beta: Custom Blocks",
  "Build your own blocks with the agent.",
  "Dec 3, 2026 · Changelog",
  "Introducing Documents",
  "Write specs next to your issues. Pricing: Business plan $16 per user/month.",
  "Published November 2, 2026",
  "Faster search",
  "Search is twice as fast.",
  "2026-10-01",
  "API rate limits raised",
  "The old v1 API will be removed on December 1, 2026 for every workspace that has not migrated yet, so plan ahead.",
  "© 2026 Example Inc.",
];

describe("dated entries on a changelog", () => {
  it("reads the date formats changelogs use", () => {
    expect(headingDate("December 16, 2026")?.toISOString().slice(0, 10)).toBe("2026-12-16");
    expect(headingDate("Dec 7, 2026 · Changelog")?.toISOString().slice(0, 10)).toBe("2026-12-07");
    expect(headingDate("16 December 2026")?.toISOString().slice(0, 10)).toBe("2026-12-16");
    expect(headingDate("Published December 14, 2026")?.toISOString().slice(0, 10)).toBe("2026-12-14");
    expect(headingDate("2026-10-01")?.toISOString().slice(0, 10)).toBe("2026-10-01");
    expect(headingDate("v2.3.0 · Dec 3, 2026")?.toISOString().slice(0, 10)).toBe("2026-12-03");
  });
  it("ignores a sentence that mentions a date, and lines with no date", () => {
    expect(headingDate("The old v1 API will be removed on December 1, 2026 for every workspace that has not migrated yet.")).toBeNull();
    expect(headingDate("Faster search")).toBeNull();
    expect(headingDate("February 30, 2026 something")?.getUTCMonth()).toBe(2); // JS rolls the date over: still a heading, never a crash
  });
  it("splits the page into entries with titles", () => {
    const e = datedEntries(PAGE);
    expect(e.map((x) => x.date)).toEqual(["2026-12-16", "2026-12-03", "2026-11-02", "2026-10-01"]);
    expect(e[0].title).toBe("Now in beta: Custom Blocks");
    expect(e[1].title).toBe("Introducing Documents");
  });
  it("rebuilds the page as it stood 30 days ago by removing the recent entries", () => {
    const b = recentBaseline(PAGE, NOW)!;
    expect(b.entries.map((x) => x.title)).toEqual(["Now in beta: Custom Blocks", "Introducing Documents"]);
    expect(b.prevLines).toEqual(["Changelog", ...PAGE.slice(7)]);
    expect(b.since.slice(0, 10)).toBe("2026-11-17");
  });
  it("finds nothing on a page with no recent dates, or with a single date", () => {
    expect(recentBaseline(PAGE, new Date("2027-06-01T00:00:00Z"))).toBeNull();
    expect(recentBaseline(["Pricing", "December 16, 2026", "Pro $20/month"], NOW)).toBeNull();
    expect(recentBaseline(["Pricing", "Pro $20/month"], NOW)).toBeNull();
  });
  it("keeps the newest entries when a page dates many", () => {
    const many = Array.from({ length: 12 }, (_, i) => [`December ${16 - i}, 2026`, `Update ${i}`]).flat();
    const b = recentBaseline(many, NOW, { max: 3 })!;
    expect(b.entries.map((x) => x.title)).toEqual(["Update 0", "Update 1", "Update 2"]);
  });
  it("turns the recent entries into a change the filters keep, without false price signals", async () => {
    const b = recentBaseline(PAGE, NOW)!;
    const c = (await makeChange({ source: { id: "src_x", type: "changelog" }, rivalId: "rv_x", prev: { lines: b.prevLines, hash: "p", at: b.since }, next: { lines: PAGE, hash: "n", at: NOW.toISOString() }, noPrices: true }))!;
    expect(c.status).toBe("new");
    expect(c.signals.priceChanges).toEqual([]);
    expect(c.signals.keywordHits).toEqual(expect.arrayContaining(["beta"]));
    expect(c.hunks.flatMap((h) => h.after)).toEqual(expect.arrayContaining(["Introducing Documents", "Now in beta: Custom Blocks"]));
    expect(c.hunks.flatMap((h) => h.before)).toEqual([]);
  });
});

describe("quotes from real pages", () => {
  it("match across the gaps the page leaves around links and inline tags", async () => {
    const { verifyQuote } = await import("@/lib/engine/verify");
    const page = ["We're introducing Linear Documents , a simple way for your whole company to write and share knowledge ( now in beta ) ."];
    expect(verifyQuote("We're introducing Linear Documents, a simple way for your whole company", page)).toBe(true);
    expect(verifyQuote("share knowledge (now in beta).", page)).toBe(true);
    expect(verifyQuote("We're introducing Linear Notes, a simple way for your whole company", page)).toBe(false);
  });
});

describe("French changelogs", () => {
  it("read French dates", () => {
    const d = (l: string) => headingDate(l)?.toISOString().slice(0, 10);
    expect(d("16 décembre 2026")).toBe("2026-12-16");
    expect(d("1er déc. 2026")).toBe("2026-12-01");
    expect(d("Publié le 3 juin 2026")).toBe("2026-06-03");
    expect(d("mardi 7 juillet 2026")).toBe("2026-07-07");
    expect(d("12 févr. 2026")).toBe("2026-02-12");
    expect(d("4 août 2026")).toBe("2026-08-04");
    expect(d("21 mars 2026")).toBe("2026-03-21");
  });
});

describe("entry titles", () => {
  it("skip the link label next to the date", () => {
    const e = datedEntries(["November 24, 2026", "Read", "Faster sending for large lists", "November 2, 2026", "Read more", "Dark mode"]);
    expect(e.map((x) => x.title)).toEqual(["Faster sending for large lists", "Dark mode"]);
  });
});
