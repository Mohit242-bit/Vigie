import { describe, expect, it } from "vitest";
import { lumaSlugFor, pitchTag, eventsAround } from "@/lib/opportunities/nearby";
import type { Opportunity } from "@/lib/types";

describe("the Luma city page for a founder", () => {
  it("uses the nearest city page within 400 km", () => {
    expect(lumaSlugFor({ city: "Pune", lat: 18.52, lon: 73.856 })).toBe("mumbai");
    expect(lumaSlugFor({ city: "Gurugram", lat: 28.459, lon: 77.027 })).toBe("new-delhi");
    expect(lumaSlugFor({ city: "Montreuil", lat: 48.864, lon: 2.443 })).toBe("paris");
    expect(lumaSlugFor({ city: "Bengaluru", lat: 12.972, lon: 77.595 })).toBe("bengaluru");
  });
  it("else tries a page named after the founder's own city", () => {
    expect(lumaSlugFor({ city: "Kolkata", lat: 22.573, lon: 88.364 })).toBe("kolkata");
    expect(lumaSlugFor({ city: "Saint-Étienne du Rouvray", lat: -60, lon: 0 })).toBe("saint-etienne-du-rouvray");
  });
});

const ev = (o: Partial<Opportunity>): Opportunity => ({ id: o.title ?? "x", source: "luma", kind: "meetup", title: "x", url: "https://luma.com/x", mode: "in_person", themes: [], flags: [], status: "new", ...o });

describe("events for a founder", () => {
  it("tags places to pitch and startup crowds", () => {
    expect(pitchTag(ev({ title: "AI Founders Demo Night" }))).toBe("pitch");
    expect(pitchTag(ev({ title: "Pitch Days: Edition #3" }))).toBe("pitch");
    expect(pitchTag(ev({ title: "Female Founders Raise 2027" }))).toBe("pitch");
    expect(pitchTag(ev({ title: "Mumbai Startup Meetup" }))).toBe("founders");
    expect(pitchTag(ev({ title: "Finissage: an art show" }))).toBe(null);
    expect(pitchTag(ev({ title: "Seed program", kind: "accelerator" }))).toBe("founders");
  });
  it("counts what is near and for them, and lists places to pitch first", () => {
    const now = new Date("2026-12-17T10:00:00Z");
    const home = { city: "Paris", state: "", countryCode: "FR", lat: 48.857, lon: 2.352 };
    const s = (total: number, km?: number) => ({ total, loc: 0, fit: 0, value: 0, urgency: 0, quality: 0, costPenalty: 0, distanceKm: km });
    const items = [
      ev({ title: "Art finissage", startAt: "2026-12-18T18:00:00Z", score: s(0.9, 2) }),
      ev({ title: "Founders Afterwork", startAt: "2026-12-19T18:00:00Z", score: s(0.5, 3) }),
      ev({ title: "Paris Pitch Night", startAt: "2026-12-20T18:00:00Z", score: s(0.4, 4) }),
      ev({ title: "SaaS growth meetup", startAt: "2026-12-21T18:00:00Z", score: s(0.6, 5) }),
      ev({ title: "Founders in Marseille", startAt: "2026-12-21T18:00:00Z", score: s(0.7, 661) }),
      ev({ title: "Global AI hackathon", kind: "hackathon", mode: "online", source: "devpost", deadlineAt: "2026-12-30T18:00:00Z", score: s(0.8) }),
      ev({ title: "Old meetup", startAt: "2026-12-01T18:00:00Z", score: s(0.9, 1) }),
      ev({ title: "Far future demo day", startAt: "2027-03-01T18:00:00Z", score: s(0.9, 1) }),
    ];
    const r = eventsAround(items, { home, sectorTags: ["saas"] }, now);
    expect(r.near.map((o) => o.title)).toEqual(["Art finissage", "Founders Afterwork", "Paris Pitch Night", "SaaS growth meetup"]);
    expect(r.forYou.map((o) => o.title)).toEqual(["Founders Afterwork", "Paris Pitch Night", "SaaS growth meetup"]);
    expect(r.online.map((o) => o.title)).toEqual(["Global AI hackathon"]);
    expect(r.pitch.map((o) => o.title)).toEqual(["Paris Pitch Night"]);
    expect(r.top.map((o) => o.title)).toEqual(["Paris Pitch Night", "SaaS growth meetup", "Founders Afterwork"]);
  });
});
