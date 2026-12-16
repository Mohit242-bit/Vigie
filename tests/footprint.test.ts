import { describe, expect, it } from "vitest";
import { callsFootprint, fmtWh, ledMinutes, modelSize, requestFootprint } from "@/lib/footprint";

describe("EcoLogits-style footprint", () => {
  it("knows the public sizes of the open-weight models Vigie uses", () => {
    expect(modelSize("openai/gpt-oss-120b")).toMatchObject({ totalB: 117, activeB: 5.1 });
    expect(modelSize("openai/gpt-oss-20b:free")).toMatchObject({ activeB: 3.6 });
    expect(modelSize("qwen/qwen3.8-27b")?.assumed).toBe(true);
    expect(modelSize("openai/gpt-4.1-mini")).toBeNull(); // closed model: no size, no made-up number
  });
  it("matches a hand calculation for a long gpt-oss-120b answer", () => {
    // 1467 output tokens; 4 H100s (1.2 × 117B × 2 bytes = 280.8 GB); ~4.34e-5 Wh per token per GPU; PUE 1.2
    const f = requestFootprint("openai/gpt-oss-120b", 1467)!;
    expect(f.wh).toBeCloseTo(0.353, 2);
    expect(f.gCo2).toBeCloseTo(0.176, 2);
  });
  it("is small for a short triage answer on one GPU", () => {
    const f = requestFootprint("openai/gpt-oss-20b", 108)!;
    expect(f.wh).toBeGreaterThan(0.005); expect(f.wh).toBeLessThan(0.01);
  });
  it("adds up successful calls and counts the ones it cannot estimate", () => {
    const r = callsFootprint([
      { ok: true, provider: "groq", model: "openai/gpt-oss-20b", tokensOut: 100 },
      { ok: true, provider: "github", model: "openai/gpt-4.1-mini", tokensOut: 100 },
      { ok: false, provider: "groq", model: "openai/gpt-oss-20b", tokensOut: 100 },
      { ok: true, provider: "rules", model: "rules", tokensOut: 0 },
    ]);
    expect(r.estimated).toBe(1); expect(r.unknown).toBe(1); expect(r.wh).toBeGreaterThan(0);
  });
  it("formats energy for people", () => {
    expect(fmtWh(1.234)).toBe("1.2 Wh"); expect(fmtWh(0.353)).toBe("0.35 Wh"); expect(fmtWh(0.018)).toBe("18 mWh"); expect(fmtWh(12.4)).toBe("12 Wh");
    expect(ledMinutes(1)).toBe(6);
  });
});
