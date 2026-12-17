import { describe, expect, it } from "vitest";
import { guessCustomer, guessName, guessProfile, guessTags, siteMeta } from "@/lib/start/profileGuess";
import { rubricFrom } from "@/lib/customers/rubricFromProfile";

const HTML = `<html><head><title>Plane – Project management for teams and AI agents</title>
<meta name="description" content="Plane is open-source project management built for fast-growing software teams. Plan, track and ship with Projects, Wiki and AI.">
</head><body><nav>Home</nav><h1>Plan, track and ship</h1><p>Trusted by 30,000 teams</p></body></html>`;

describe("profile guess from a homepage", () => {
  it("reads title, description and first heading", () => {
    const m = siteMeta(HTML);
    expect(m.title).toBe("Plane – Project management for teams and AI agents");
    expect(m.description).toMatch(/^Plane is open-source project management/);
    expect(m.h1).toBe("Plan, track and ship");
  });
  it("takes the name from the site name, the title part that matches the domain, or the domain", () => {
    expect(guessName({ title: "Anything", siteName: "Notion" }, "notion.com")).toBe("Notion");
    expect(guessName({ title: "Plane – Project management", siteName: "" }, "plane.so")).toBe("Plane");
    expect(guessName({ title: "The best email API | Resend", siteName: "" }, "resend.com")).toBe("Resend");
    expect(guessName({ title: "Welcome!", siteName: "" }, "acme-tools.io")).toBe("Acme-tools");
  });
  it("finds who it is for, and drops phrases too vague to search for", () => {
    expect(guessCustomer("Open-source project management built for fast-growing software teams.")).toBe("fast-growing software teams");
    expect(guessCustomer("Accounting software for small businesses and freelancers")).toBe("small businesses and freelancers");
    expect(guessCustomer("Scheduling for your team")).toBe("");
    expect(guessCustomer("Trusted by millions of people")).toBe("");
  });
  it("tags the sector by what the page talks about", () => {
    expect(guessTags("Invoices, payments and payroll for small businesses")).toContain("fintech");
    expect(guessTags("AI code review for engineering teams: an agent on every pull request")).toEqual(expect.arrayContaining(["ai", "devtools"]));
  });
  it("puts it together, with the description as the one-liner", () => {
    const p = guessProfile(siteMeta(HTML), ["Plan, track and ship"], "plane.so");
    expect(p.startupName).toBe("Plane");
    expect(p.oneLiner).toBe("Plane is open-source project management built for fast-growing software teams. Plan, track and ship with Projects, Wiki and AI.");
    expect(p.icpText).toBe("Fast-growing software teams");
    expect(p.sectorTags.length).toBeGreaterThan(0);
  });
});

describe("customer checklist from the founder's words", () => {
  it("keeps unique keys and real keywords, positive attributes first", () => {
    const r = rubricFrom({ attributes: [
      { key: "big", label: "Very large company", keywords: ["Fortune 500"], weight: 1, kind: "disqualifier" },
      { key: "saas", label: "Software company", keywords: ["SaaS", " saas ", "B2B"], weight: 4, kind: "positive" },
      { key: "saas", label: "Duplicate", keywords: ["x y"], weight: 2, kind: "positive" },
      { key: "remote", label: "Remote", keywords: ["remote"], weight: 2, kind: "positive" },
    ], clarifyingQuestions: [] }, "2026-12-17T00:00:00Z");
    expect(r.attributes.map((a) => a.key)).toEqual(["saas", "remote", "big"]);
    expect(r.attributes[0].keywords).toEqual(["saas", "b2b"]);
    expect(r.version).toBe(1);
  });
});
