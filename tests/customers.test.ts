import { describe, it, expect } from "vitest";
import type { Account, Rubric } from "@/lib/types";
import { stripPII } from "@/lib/customers/privacy";
import { mapHnThread, htmlToText, cleanCompany } from "@/lib/customers/hn";
import { scoreAccount, pickAccounts } from "@/lib/customers/score";
import { revealedPreferences, suggestRubricChanges, applySuggestion, vocabAttributes } from "@/lib/customers/revealed";
import { claimTrace } from "@/lib/engine/verify";

const rubric: Rubric = { version: 1, updatedAt: "x", attributes: [
  { key: "industry", label: "Fintech or devtools", keywords: ["fintech", "developer tools"], weight: 4, kind: "positive" },
  { key: "stack", label: "GitHub shop", keywords: ["github"], weight: 3, kind: "positive" },
  { key: "qa", label: "Hiring QA", keywords: ["qa engineer", "test automation"], weight: 3, kind: "positive" },
  { key: "big", label: "Large enterprise", keywords: ["fortune 500", "10,000 employees"], weight: 1, kind: "disqualifier" },
] };
const acc = (id: string, text: string): Account => ({ id, source: "demo", company: id, postUrl: "u", text, matches: [], score: 0, status: "new" });

describe("privacy", () => {
  it("strips emails, phones, handles and contact-name lines", () => {
    const out = stripPII("Acme | Backend | Remote\nApply: jobs@acme.io or +1 (415) 555-0100\nPing @jane_doe on X\nContact Jane Smith for details\nWe build fintech tools.");
    expect(out).not.toMatch(/@acme|555|jane_doe|Jane Smith/);
    expect(out).toContain("[email removed]");
    expect(out).toContain("We build fintech tools.");
  });
  it("truncates to 2000 chars", () => expect(stripPII("x".repeat(5000))).toHaveLength(2000));
});

describe("HN mapping", () => {
  const thread = { id: 1, children: [
    { id: 11, created_at: "2026-12-01T00:00:00Z", author: "someone", text: "Acme Inc (YC W21) | Backend Engineer | Remote | https://www.acme.io/jobs<p>We build payment APIs for fintech teams on GitHub. Email careers@acme.io" },
    { id: 12, text: "[flagged] spam" }, { id: 13, text: null }, { id: 14, text: "Just a rambling comment without any structure at all that is clearly not a job post but a long reply of more than 140 characters in a single line." },
    { id: 15, text: "Remote | everyone welcome" },
  ] };
  it("extracts company, domain, post url; never the author", () => {
    const a = mapHnThread(thread);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ id: "hn_11", company: "Acme", companyUrl: "https://acme.io", postUrl: "https://news.ycombinator.com/item?id=11", source: "hn_whoishiring" });
    expect(JSON.stringify(a)).not.toContain("someone");
    expect(a[0].text).not.toContain("careers@acme.io");
  });
  it("html to text and company cleaning", () => {
    expect(htmlToText("a<p>b<br>c")).toBe("a\nb\nc");
    expect(cleanCompany("Stripe, Inc. (YC S09)")).toBe("Stripe");
  });
});

describe("regressions from live data", () => {
  it("snippet keeps the first character of the post", () => {
    const a = scoreAccount(acc("m", "Mastra YC'25 | AI Engineer | REMOTE | Full-time"), rubric);
    expect(scoreAccount(acc("m", "Mastra uses GitHub for everything."), rubric).matches[0].snippet.startsWith("Mastra")).toBe(true);
    void a;
  });
  it("job-seeker posts are not companies", () => {
    const t = { id: 1, children: [{ id: 2, text: "SEEKING WORK | Remote | I build things" }, { id: 3, text: "Location: Tallinn, Estonia<p>Remote: Yes<p>Résumé/CV: https://x.io" }, { id: 4, text: "Acme | Engineer | Remote | https://acme.io<p>We hire." }] };
    expect(mapHnThread(t).map((a) => a.company)).toEqual(["Acme"]);
  });
});

describe("scoring", () => {
  it("weighted match with verbatim snippets", () => {
    const a = scoreAccount(acc("a", "We are a fintech startup. Our team uses GitHub daily. Hiring a QA Engineer to own test strategy."), rubric);
    expect(a.score).toBe(1);
    expect(a.matches.map((m) => m.attributeKey).sort()).toEqual(["industry", "qa", "stack"]);
    for (const m of a.matches) expect(a.text).toContain(m.snippet);
  });
  it("partial score; disqualifier zeroes and records why", () => {
    expect(scoreAccount(acc("b", "Fintech company."), rubric).score).toBe(0.4);
    const d = scoreAccount(acc("c", "Fintech. A Fortune 500 bank."), rubric);
    expect(d).toMatchObject({ score: 0, disqualifiedBy: "Large enterprise", matches: [] });
  });
  it("word boundaries: 'github' inside 'githubusercontent' does not match", () => expect(scoreAccount(acc("d", "see githubusercontent.com"), rubric).matches).toHaveLength(0));
  it("pickAccounts: threshold, undecided only, top N sorted", () => {
    const list = [scoreAccount(acc("a", "fintech github qa engineer"), rubric), scoreAccount(acc("b", "fintech"), rubric), scoreAccount(acc("c", "nothing"), rubric), scoreAccount(acc("d", "fintech fortune 500"), rubric)];
    expect(pickAccounts(list, new Set()).map((x) => x.id)).toEqual(["a", "b"]);
    expect(pickAccounts(list, new Set(["a"])).map((x) => x.id)).toEqual(["b"]);
  });
  it("two signals fit even below 40% of a long checklist", () => {
    const long = { ...rubric, attributes: [...rubric.attributes, ...["a1", "a2", "a3", "a4"].map((k) => ({ key: k, label: k, keywords: [`zz${k}`], weight: 5, kind: "positive" as const }))] };
    const two = scoreAccount(acc("e", "fintech team on github"), long);
    expect(two.score).toBeLessThan(0.4);
    expect(pickAccounts([two], new Set()).map((x) => x.id)).toEqual(["e"]);
    expect(pickAccounts([scoreAccount(acc("f", "fintech only"), long)], new Set())).toEqual([]);
  });
});

describe("revealed preferences", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ id: `i${i}`, attrs: i < 5 ? ["devtools", "remote"] : ["fintech", "onsite"] }));
  const attrs = (i: { attrs: string[] }) => i.attrs;
  it("guard: needs >=8 decisions with >=3 accepts and >=3 rejects", () => {
    expect(revealedPreferences(items, new Map(items.slice(0, 6).map((i) => [i.id, "accept" as const])), attrs)).toEqual([]);
    expect(revealedPreferences(items, new Map(items.map((i) => [i.id, "accept" as const])), attrs)).toEqual([]);
  });
  it("lift math: devtools accepted 5/5 vs base 5/10", () => {
    const dec = new Map(items.map((i, n) => [i.id, n < 5 ? ("accept" as const) : ("reject" as const)]));
    const l = revealedPreferences(items, dec, attrs);
    expect(l.find((x) => x.attr === "devtools")).toMatchObject({ nWith: 5, acceptRateWith: 1, baseRate: 0.5, lift: 2 });
    expect(l.find((x) => x.attr === "fintech")).toMatchObject({ lift: 0 });
  });
  it("suggestions and applying them bump the version", () => {
    const dec = new Map(items.map((i, n) => [i.id, n < 5 ? ("accept" as const) : ("reject" as const)]));
    const sugg = suggestRubricChanges(revealedPreferences(items, dec, attrs), rubric);
    expect(sugg.find((s) => s.kind === "add" && s.attr === "devtools")).toBeTruthy();
    expect(sugg.find((s) => s.kind === "lower" && s.attr === "industry")).toBeTruthy(); // 'fintech' keyword in rubric.industry has lift 0
    const next = applySuggestion(rubric, sugg.find((s) => s.kind === "add")!);
    expect(next.version).toBe(2);
    expect(next.attributes.length).toBe(rubric.attributes.length + 1);
  });
  it("vocab attributes incl. team size", () => expect(vocabAttributes("A remote seed-stage fintech, team of 12")).toEqual(expect.arrayContaining(["fintech", "remote", "seed", "team 11–50"])));
});

describe("opener claim tracing", () => {
  it("supported vs unsupported sentences", () => {
    const ev = ["Hiring a QA Engineer to own test strategy"];
    expect(claimTrace("Saw you are hiring a QA Engineer to own test strategy.", ev, "AI code review for small teams")).toBe(true);
    expect(claimTrace("Congrats on your Series B funding round.", ev, "AI code review")).toBe(false);
  });
});
