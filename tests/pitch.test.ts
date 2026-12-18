import { describe, expect, it } from "vitest";
import { PITCH, PITCH_TOTAL, locatePitch, mapLocal } from "@/components/film/pitch";
import { SCENES } from "@/components/film/scenes";

describe("the drawn pitch (/film/pitch)", () => {
  it("lasts about the video's two minutes of drawing", () => {
    expect(PITCH_TOTAL).toBeGreaterThan(100);
    expect(PITCH_TOTAL).toBeLessThan(120);
  });

  it("keeps every segment's timing map in order and inside its scene", () => {
    for (const s of PITCH) {
      const max = SCENES.find((x) => x.id === s.id)?.dur ?? s.dur;
      expect(s.map[0][0]).toBe(0);
      expect(s.map[s.map.length - 1][0]).toBeCloseTo(s.dur, 5);
      for (let i = 1; i < s.map.length; i++) {
        expect(s.map[i][0]).toBeGreaterThanOrEqual(s.map[i - 1][0]);
        expect(s.map[i][1]).toBeGreaterThanOrEqual(s.map[i - 1][1]);
      }
      for (const [, l] of s.map) {
        expect(l).toBeGreaterThanOrEqual(0);
        expect(l).toBeLessThanOrEqual(max);
      }
    }
  });

  it("interpolates between points and cuts where a time repeats", () => {
    const m: [number, number][] = [[0, 0], [1, 2], [1, 5], [2, 6]];
    expect(mapLocal(m, 0.5)).toBe(1);
    expect(mapLocal(m, 1)).toBe(5);
    expect(mapLocal(m, 1.5)).toBe(5.5);
    expect(mapLocal(m, 3)).toBe(6);
  });

  it("finds the segment for any moment", () => {
    expect(locatePitch(0).i).toBe(0);
    const next = locatePitch(PITCH[0].dur + 0.1);
    expect(next.i).toBe(1);
    expect(next.g).toBeCloseTo(0.1, 5);
    expect(locatePitch(PITCH_TOTAL + 5).i).toBe(PITCH.length - 1);
  });
});
