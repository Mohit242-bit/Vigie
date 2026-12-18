import { describe, it, expect } from "vitest";
import devpostFixture from "./fixtures/devpost.json";
import { fetchDevpost } from "@/lib/opportunities/connectors/devpost";
import { withBudget } from "@/lib/opportunities/aggregate.server";

describe("listings answer in time", () => {
  it("withBudget passes a quick answer through and rejects a slow one", async () => {
    await expect(withBudget(Promise.resolve(7), 50)).resolves.toBe(7);
    await expect(withBudget(new Promise((r) => setTimeout(() => r(1), 200)), 20)).rejects.toThrow("no answer within 0.02 s");
  });

  it("Devpost: page 1 sets the count, the rest four at a time, a failed page costs only itself", async () => {
    const asked: number[] = [];
    let open = 0, peak = 0;
    const read = async (p: number) => {
      asked.push(p); open++; peak = Math.max(peak, open);
      await new Promise((r) => setTimeout(r, 5));
      open--;
      if (p === 3) throw new Error("HTTP 500");
      return devpostFixture as never;
    };
    const items = await fetchDevpost(20, read);
    // 148 hackathons at 9 a page: 17 pages, each asked once, never more than four at a time.
    expect([...asked].sort((a, b) => a - b)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(peak).toBeLessThanOrEqual(4);
    const perPage = (await fetchDevpost(1, async () => devpostFixture as never)).length;
    expect(perPage).toBeGreaterThan(0);
    expect(items.length).toBe(perPage * 16);
  });

  it("Devpost: an empty first page means no hackathons, and nothing else is asked", async () => {
    const asked: number[] = [];
    expect(await fetchDevpost(20, async (p) => { asked.push(p); return { hackathons: [], meta: { total_count: 0, per_page: 9 } } as never; })).toEqual([]);
    expect(asked).toEqual([1]);
  });
});
