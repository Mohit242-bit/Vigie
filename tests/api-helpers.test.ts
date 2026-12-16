import { afterEach, describe, expect, it } from "vitest";
import { clientIp, rateLimit, cleanDomain } from "@/lib/api";

const req = (h: Record<string, string>) => new Request("http://x.test/", { headers: h });
const env = { ...process.env };
afterEach(() => { process.env = { ...env }; });

describe("clientIp: a visitor cannot pick their own address", () => {
  it("ignores a forged first X-Forwarded-For entry and uses the one the proxy appended", () => {
    delete process.env.VERCEL; delete process.env.VIGIE_CLIENT_IP_HEADER;
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6, 9.9.9.9" }))).toBe("9.9.9.9");
    expect(clientIp(req({ "x-forwarded-for": "9.9.9.9" }))).toBe("9.9.9.9");
  });
  it("on Vercel it trusts only the platform header, even if X-Forwarded-For is forged", () => {
    process.env.VERCEL = "1"; delete process.env.VIGIE_CLIENT_IP_HEADER;
    expect(clientIp(req({ "x-vercel-forwarded-for": "2.2.2.2", "x-forwarded-for": "6.6.6.6" }))).toBe("2.2.2.2");
    expect(clientIp(req({ "x-forwarded-for": "6.6.6.6" }))).toBe("unknown");
  });
  it("can be pointed at another header (Cloudflare) and rejects oversized values", () => {
    process.env.VIGIE_CLIENT_IP_HEADER = "CF-Connecting-IP";
    expect(clientIp(req({ "cf-connecting-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientIp(req({ "cf-connecting-ip": "x".repeat(200) }))).toBe("unknown");
  });
  it("falls back to one shared strict bucket when there is no proxy", () => {
    delete process.env.VERCEL; delete process.env.VIGIE_CLIENT_IP_HEADER;
    expect(clientIp(req({}))).toBe("unknown");
  });
});

describe("rateLimit", () => {
  it("allows up to max inside the window and then refuses", () => {
    const k = "t|" + Math.random();
    expect([1, 2, 3].map(() => rateLimit(k, 3, 60_000))).toEqual([true, true, true]);
    expect(rateLimit(k, 3, 60_000)).toBe(false);
    expect(rateLimit(k + "other", 3, 60_000)).toBe(true);
  });
});

describe("cleanDomain", () => {
  it("normalises and rejects junk", () => {
    expect(cleanDomain("https://www.Cursor.com/pricing")).toBe("cursor.com");
    expect(cleanDomain("localhost")).toBeNull();
    expect(cleanDomain("a b.com")).toBeNull();
  });
});
