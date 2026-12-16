import { describe, it, expect } from "vitest";
import { extractPricePoints, diffPrices, parseAmount } from "@/lib/engine/prices";
import { classifyFunction, jobDelta, mapGreenhouse, mapLever, mapAshby } from "@/lib/engine/jobs";

const first = (line: string) => extractPricePoints([line])[0];

describe("prices", () => {
  it.each([
    ["$20/mo", 20, "USD"], ["US$16 per user/month", 16, "USD"], ["€16 /mois", 16, "EUR"], ["16 €", 16, "EUR"],
    ["16,50 €", 16.5, "EUR"], ["1 499 €", 1499, "EUR"], ["1.499 €", 1499, "EUR"], ["1.499,00 €", 1499, "EUR"],
    ["₹1,499/month", 1499, "INR"], ["₹1,49,999/year", 149999, "INR"], ["Rs. 999", 999, "INR"], ["$1,499.99", 1499.99, "USD"],
  ])("parses %s", (line, amount, cur) => {
    const p = first(line as string);
    expect(p.amount).toBe(amount);
    expect(p.currency).toBe(cur);
  });
  it("does not read 'hours 20' or '20%' as prices", () => {
    expect(extractPricePoints(["hours 20 left"])).toHaveLength(0);
    expect(extractPricePoints(["Save 20% today"])).toHaveLength(0);
  });
  it("period and per-seat", () => {
    expect(first("$16 per user / month")).toMatchObject({ period: "month", perSeat: true });
    expect(first("$20 per year").period).toBe("year");
    expect(extractPricePoints(["$20", "/month"])[0].period).toBe("month");
  });
  it("free and contact sales", () => {
    const pts = extractPricePoints(["Hobby", "Free", "Enterprise", "Contact sales"]);
    expect(pts.find((p) => p.amount === 0)).toBeTruthy();
    expect(pts.find((p) => p.amount === -1)?.plan).toBe("Enterprise");
  });
  it("associates plan names", () => {
    const pts = extractPricePoints(["Pro", "$20", "/month", "Ultra", "$200 /month"]);
    expect(pts.map((p) => p.plan)).toEqual(["Pro", "Ultra"]);
  });
  it("detects +20% change, added and removed plans", () => {
    const a = extractPricePoints(["Pro", "$20 /month", "Team", "$40 /month"]);
    const b = extractPricePoints(["Pro", "$24 /month", "Ultra", "$200 /month"]);
    const ch = diffPrices(a, b);
    expect(ch.find((c) => c.kind === "changed")).toMatchObject({ plan: "Pro", pct: 20 });
    expect(ch.find((c) => c.kind === "added")?.plan).toBe("Ultra");
    expect(ch.find((c) => c.kind === "removed")?.plan).toBe("Team");
  });
  it("collapses all-currency swaps to currency_variant", () => {
    const a = extractPricePoints(["Pro", "$20 /month", "Team", "$40 /month"]);
    const b = extractPricePoints(["Pro", "€18 /month", "Team", "€36 /month"]);
    expect(diffPrices(a, b)).toEqual([{ plan: "*", kind: "currency_variant" }]);
  });
  it("parseAmount edge cases", () => {
    expect(parseAmount("1,499", "$")).toBe(1499);
    expect(parseAmount("1.499", "$")).toBe(1.499);
  });
});

describe("jobs", () => {
  it.each([
    ["Enterprise Account Executive", "enterprise"], ["VP of Sales", "leadership"], ["Solutions Engineer", "support"],
    ["AI Engineer", "ai"], ["Senior Backend Engineer", "engineering"], ["Product Marketing Manager", "marketing"],
    ["Security Engineer", "security"], ["Office Manager", "other"],
  ])("classifies %s", (t, f) => expect(classifyFunction(t)).toBe(f));

  it("maps ATS shapes", () => {
    expect(mapGreenhouse({ jobs: [{ id: 1, title: "Data Engineer", location: { name: "Paris, France" }, absolute_url: "u" }] })[0]).toMatchObject({ id: "1", country: "FR", function: "engineering" });
    expect(mapLever([{ id: "a", text: "Account Executive", categories: { location: "London, UK" }, hostedUrl: "u", createdAt: 1700000000000 }])[0]).toMatchObject({ country: "GB", function: "sales" });
    expect(mapAshby({ jobs: [{ id: "x", title: "Head of Marketing", location: "Remote", jobUrl: "u" }] })[0].function).toBe("leadership");
  });
  it("job delta: added/removed/newCountries", () => {
    const prev = mapGreenhouse({ jobs: [{ id: 1, title: "Backend Engineer", location: { name: "Paris, France" } }, { id: 2, title: "Designer", location: { name: "Paris, France" } }] });
    const next = mapGreenhouse({ jobs: [{ id: 1, title: "Backend Engineer", location: { name: "Paris, France" } },
      { id: 3, title: "Enterprise AE", location: { name: "Berlin, Germany" } }, { id: 4, title: "Sales Manager", location: { name: "Berlin, Germany" } }] });
    const d = jobDelta(prev, next);
    expect(d.added.map((j) => j.id)).toEqual(["3", "4"]);
    expect(d.removed.map((j) => j.id)).toEqual(["2"]);
    expect(d.newCountries).toEqual(["DE"]);
    expect(d.byFunction.enterprise).toBe(1);
  });
});

describe("plan detection ignores feature text", () => {
  it("'Everything in Free and' is not a plan", () => {
    const pts = extractPricePoints(["Pro", "Everything in Free and", "$15 /month"]);
    expect(pts[0].plan).toBe("Pro");
  });
});

import { countryOf } from "@/lib/engine/jobs";
describe("countryOf", () => {
  it.each([
    ["San Francisco, CA", "US"], ["Remote - US", "US"], ["London, UK", "GB"], ["Paris, France", "FR"],
    ["Berlin, Germany", "DE"], ["Remote", undefined], ["Toronto, Canada", "CA"], ["New York, NY", "US"],
  ])("%s", (loc, want) => expect(countryOf(loc as string)).toBe(want));
});

describe("currency variant ignores free/custom plans", () => {
  it("Free + two priced plans swapping currency is still a variant", () => {
    const a = extractPricePoints(["Hobby", "Free", "Pro", "$20 /month", "Teams", "$40 /month"]);
    const b = extractPricePoints(["Hobby", "Free", "Pro", "€18 /month", "Teams", "€36 /month"]);
    expect(diffPrices(a, b)).toEqual([{ plan: "*", kind: "currency_variant" }]);
  });
  it("a real price change plus a swap on another plan is not collapsed", () => {
    const a = extractPricePoints(["Pro", "$20 /month", "Teams", "$40 /month"]);
    const b = extractPricePoints(["Pro", "$25 /month", "Teams", "€36 /month"]);
    expect(diffPrices(a, b).some((c) => c.kind === "changed")).toBe(true);
  });
});
