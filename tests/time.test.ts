import { describe, it, expect } from "vitest";
import { isoWeekKey, weekStart, weekEnd, waybackToIso } from "@/lib/time";

describe("iso weeks", () => {
  it("keys", () => {
    expect(isoWeekKey("2025-01-01T00:00:00Z")).toBe("2025-W01");
    expect(isoWeekKey("2024-12-30T10:00:00Z")).toBe("2025-W01"); // Monday of 2025-W01
    expect(isoWeekKey("2025-12-31T00:00:00Z")).toBe("2026-W01");
    expect(isoWeekKey("2025-07-02T16:42:53Z")).toBe("2025-W27");
    expect(isoWeekKey("2027-01-01T00:00:00Z")).toBe("2026-W53");
  });
  it("start/end are Monday 00:00 → Sunday 23:59:59.999", () => {
    expect(weekStart("2025-W27").toISOString()).toBe("2025-06-30T00:00:00.000Z");
    expect(weekEnd("2025-W27").toISOString()).toBe("2025-07-06T23:59:59.999Z");
    expect(weekStart("2025-W01").toISOString()).toBe("2024-12-30T00:00:00.000Z");
  });
  it("wayback timestamp", () => expect(waybackToIso("20250702164253")).toBe("2025-07-02T16:42:53Z"));
});
