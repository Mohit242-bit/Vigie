import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { mapDevpost } from "@/lib/opportunities/connectors/devpost";
import { mapDevfolio } from "@/lib/opportunities/connectors/devfolio";
import { mapUnstop } from "@/lib/opportunities/connectors/unstop";
import { mapLuma } from "@/lib/opportunities/connectors/luma";
import { parseDevpostDates, kindFromText } from "@/lib/opportunities/connectors/common";

const fx = (f: string) => fs.readFileSync(`tests/fixtures/${f}`, "utf8");

describe("devpost", () => {
  it("parses date ranges incl. year rollover", () => {
    expect(parseDevpostDates("Oct 27 - Dec 22, 2026")).toMatchObject({ startAt: "2026-10-27T00:00:00.000Z", endAt: "2026-12-22T23:59:00.000Z" });
    expect(parseDevpostDates("Dec 20, 2026 - Jan 5, 2027")).toMatchObject({ startAt: "2026-12-20T00:00:00.000Z", endAt: "2027-01-05T23:59:00.000Z" });
    expect(parseDevpostDates("Dec 28 - Jan 5, 2027").startAt).toBe("2026-12-28T00:00:00.000Z");
    expect(parseDevpostDates("Dec 5 - 19, 2026")).toMatchObject({ startAt: "2026-12-05T00:00:00.000Z", endAt: "2026-12-19T23:59:00.000Z" });
    expect(parseDevpostDates("garbage")).toEqual({});
  });
  it("maps the real fixture", () => {
    const o = mapDevpost(JSON.parse(fx("devpost.json")));
    expect(o).toHaveLength(4);
    expect(o[0]).toMatchObject({ id: expect.stringMatching(/^dp_\d+$/), source: "devpost", kind: "hackathon", mode: "online", prizeText: "$120,000", prizeUsd: 120000 });
    expect(o[0].deadlineAt).toBe("2026-12-22T23:59:00.000Z");
    expect(o[0].themes.length).toBeGreaterThan(0);
  });
  it("converts non-USD prizes and flags invite-only", () => {
    const o = mapDevpost({ hackathons: [{ id: 1, title: "X", url: "u", prize_amount: "€<span>1,000</span>", invite_only: true, open_state: "open", displayed_location: { location: "Paris, France" } }] });
    expect(o[0]).toMatchObject({ prizeUsd: 1080, flags: ["invite_only"], mode: "in_person", locationText: "Paris, France" });
  });
  it("skips ended hackathons", () => expect(mapDevpost({ hackathons: [{ id: 2, title: "Old", url: "u", open_state: "ended" }] })).toHaveLength(0));
});

describe("devfolio", () => {
  it("maps the real fixture", () => {
    const o = mapDevfolio(JSON.parse(fx("devfolio.json")));
    expect(o).toHaveLength(3);
    expect(o[0]).toMatchObject({ source: "devfolio", kind: "hackathon", url: expect.stringMatching(/^https:\/\/[a-z0-9-]+\.devfolio\.co\/$/) });
    expect(o[0].countryCode).toBe("TH");
    expect(o[0].deadlineAt).toBeTruthy();
  });
  it("women_only becomes a flag, never a filter", () => {
    const o = mapDevfolio({ hits: { hits: [{ _source: { uuid: "u", name: "N", slug: "n", hackathon_setting: { women_only: true } } }] } });
    expect(o[0].flags).toEqual(["women_only"]);
  });
});

describe("unstop", () => {
  it("maps the real fixture", () => {
    const o = mapUnstop(JSON.parse(fx("unstop.json")));
    expect(o.length).toBeGreaterThan(0);
    expect(o[0]).toMatchObject({ source: "unstop", kind: "hackathon", mode: "hybrid", city: "Sangareddi", state: "Telangana", countryCode: "IN" });
    expect(o[0].prizeUsd).toBe(Math.round(50000 * 0.012));
    expect(o[0].flags).toContain("paid");
    expect(o[0].url).toMatch(/^https:\/\/unstop\.com\//);
  });
  it("classifies pitch competitions", () => {
    const o = mapUnstop({ data: { data: [{ id: 1, title: "National Startup Pitch Challenge", type: "competitions", filters: [{ name: "Business Plan" }], region: "online" }] } });
    expect(o[0].kind).toBe("pitch_competition");
  });
});

describe("luma", () => {
  it("maps the real fixture with geo and coordinates", () => {
    const o = mapLuma(fx("luma.html"));
    expect(o).toHaveLength(4);
    expect(o[0]).toMatchObject({ source: "luma", city: "Bengaluru", state: "Karnataka", countryCode: "IN", mode: "in_person" });
    expect(o[0].url).toMatch(/^https:\/\/luma\.com\//);
  });
  it("returns [] when the page has no data", () => expect(mapLuma("<html></html>")).toEqual([]));
});

describe("kindFromText", () => {
  it.each([["Global AI Hackathon", "hackathon"], ["Investor Demo Day", "demo_day"], ["Startup Pitch Night", "pitch_competition"], ["Founders Summit", "conference"], ["Founder Meetup", "meetup"], ["Appel à projets Bpifrance", "grant"]])("%s", (t, k) => expect(kindFromText(t as string)).toBe(k));
});
