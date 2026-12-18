import { describe, it, expect } from "vitest";
import fs from "node:fs";
import type { Account, Rubric } from "@/lib/types";
import { rubricFrom, unionRubric } from "@/lib/customers/rubricFromProfile";
import { rulesIcpRubric } from "@/lib/llm/rules";
import { scoreAll, pickAccounts, weakAccounts } from "@/lib/customers/score";

const sample = JSON.parse(fs.readFileSync("data/demo/hn.cache.json", "utf8")).items as Account[];
const input = { productDescription: "Project management and issue tracking software for engineering teams at startups", icpText: "Seed and Series A SaaS startups hiring software engineers and product designers, using GitHub and React" };
// Three different answers a small model might give for the same profile: wildly different keywords.
const answers = [
  { clarifyingQuestions: [] as string[], attributes: [{ key: "a", label: "Issue tracking", keywords: ["jira", "linear"], weight: 3, kind: "positive" as const }, { key: "b", label: "Roadmaps", keywords: ["roadmap planning"], weight: 3, kind: "positive" as const }] },
  { clarifyingQuestions: [] as string[], attributes: [{ key: "x", label: "Agile", keywords: ["scrum", "sprint velocity"], weight: 3, kind: "positive" as const }, { key: "y", label: "Kanban", keywords: ["kanban board"], weight: 3, kind: "positive" as const }] },
  { clarifyingQuestions: [] as string[], attributes: [{ key: "p", label: "PM tools", keywords: ["project management"], weight: 3, kind: "positive" as const }, { key: "q", label: "Dev teams", keywords: ["engineering teams"], weight: 3, kind: "positive" as const }] },
];

describe("Customers checklist robustness", () => {
  it("the union keeps the model's attributes and adds generic groups at a lower weight", () => {
    const ai = rubricFrom(answers[0], "now");
    const u = unionRubric(ai, rulesIcpRubric(input));
    expect(u.attributes.slice(0, 2).map((a) => a.key)).toEqual(["a", "b"]);
    expect(u.attributes.length).toBeGreaterThan(2);
    expect(u.attributes.slice(2).every((a) => a.weight <= 2)).toBe(true);
    expect(u.attributes.length).toBeLessThanOrEqual(11);
  });
  it("different model answers for one profile no longer decide whether anything fits", () => {
    const counts = answers.map((o) => {
      const r: Rubric = unionRubric(rubricFrom(o, "now"), rulesIcpRubric(input));
      const scored = scoreAll(sample, r);
      return pickAccounts(scored, new Set()).length + weakAccounts(scored, new Set()).length;
    });
    for (const c of counts) expect(c).toBeGreaterThan(0);
  });
  it("weak matches need exactly one signal, are never fits, and are capped", () => {
    const r: Rubric = { version: 1, updatedAt: "x", attributes: [{ key: "a", label: "A", keywords: ["alpha"], weight: 1, kind: "positive" }, { key: "b", label: "B", keywords: ["beta"], weight: 5, kind: "positive" }, { key: "c", label: "C", keywords: ["gamma"], weight: 5, kind: "positive" }] };
    const mk = (id: string, text: string): Account => ({ id, source: "demo", company: id, postUrl: "u", text, matches: [], score: 0, status: "new" });
    const scored = scoreAll([mk("1", "alpha only here"), mk("2", "nothing"), mk("3", "alpha again"), mk("4", "alpha too"), mk("5", "alpha beta")], r);
    expect(pickAccounts(scored, new Set()).map((a) => a.id)).toEqual(["5"]);
    const weak = weakAccounts(scored, new Set(), 2);
    expect(weak).toHaveLength(2);
    expect(weak.every((a) => a.matches.length === 1)).toBe(true);
  });
});
