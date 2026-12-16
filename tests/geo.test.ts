import { describe, it, expect } from "vitest";
import { resolveLocation, citiesFor } from "@/lib/opportunities/geo.server";
import { haversineKm } from "@/lib/opportunities/geo";

describe("geo", () => {
  it("Bengaluru, India → Karnataka", () => {
    expect(resolveLocation("Bengaluru, India")).toMatchObject({ city: "Bengaluru", state: "Karnataka", countryCode: "IN", confidence: "city" });
  });
  it("alias Bangalore → Bengaluru", () => expect(resolveLocation("Bangalore")).toMatchObject({ city: "Bengaluru", countryCode: "IN" }));
  it("Mumbai alias Bombay and Gurgaon", () => {
    expect(resolveLocation("Bombay, India").city).toBe("Mumbai");
    expect(resolveLocation("Gurgaon, Haryana").state).toBe("Haryana");
  });
  it.each(["Online", "Virtual", "Remote"])("%s → online", (t) => expect(resolveLocation(t).mode).toBe("online"));
  it("fuzzy state: Maharshtra", () => expect(resolveLocation("Maharshtra, India")).toMatchObject({ state: "Maharashtra", confidence: "state" }));
  it("Paris, France resolves to France not Texas", () => expect(resolveLocation("Paris, France")).toMatchObject({ countryCode: "FR", state: "Île-de-France" }));
  it("country hint disambiguates", () => expect(resolveLocation("Hyderabad", { countryCode: "IN" }).state).toBe("Telangana"));
  it("country only / unknown", () => {
    expect(resolveLocation("India").confidence).toBe("country");
    expect(resolveLocation("Atlantis").confidence).toBe("none");
  });
  it("picker list and haversine", () => {
    expect(citiesFor("IN", 500).length).toBeGreaterThan(100);
    const blr = { lat: 12.9716, lon: 77.5946 }, mys = { lat: 12.2958, lon: 76.6394 };
    expect(Math.round(haversineKm(blr, mys))).toBeGreaterThan(120);
    expect(Math.round(haversineKm(blr, mys))).toBeLessThan(150);
  });
});
