import { describe, it, expect } from "vitest";
import { isPublicIp, safeFetch } from "@/lib/engine/fetch.server";

describe("SSRF guard", () => {
  it.each(["127.0.0.1", "10.1.2.3", "192.168.0.5", "172.16.9.9", "169.254.169.254", "0.0.0.0", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "100.64.0.1", "224.0.0.1"])("blocks %s", (ip) => expect(isPublicIp(ip)).toBe(false));
  it.each(["8.8.8.8", "93.184.216.34", "2606:4700:4700::1111"])("allows %s", (ip) => expect(isPublicIp(ip)).toBe(true));
  it("rejects private literals, localhost, bad protocol, bad port, credentials", async () => {
    for (const u of ["http://127.0.0.1/", "http://localhost/x", "http://[::1]/", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd", "ftp://example.com/", "https://example.com:8443/", "https://user:pw@example.com/", "http://foo.internal/"]) {
      const r = await safeFetch(u);
      expect(r.ok, u).toBe(false);
      expect(r.error, u).toBeTruthy();
    }
  });
  it("invalid url", async () => expect((await safeFetch("not a url")).error).toBe("invalid_url"));
});

describe("NAT64 / 6to4", () => {
  it("allows NAT64 of a public IPv4, blocks NAT64 of private/metadata IPv4", () => {
    expect(isPublicIp("64:ff9b::4c4c:1515")).toBe(true); // 76.76.21.21
    expect(isPublicIp("64:ff9b::7f00:1")).toBe(false); // 127.0.0.1
    expect(isPublicIp("64:ff9b::a9fe:a9fe")).toBe(false); // 169.254.169.254
    expect(isPublicIp("2002:0808:0808::1")).toBe(true); // 6to4 of 8.8.8.8
    expect(isPublicIp("2002:7f00:0001::1")).toBe(false); // 6to4 of 127.0.0.1
  });
});

import { cleanDomain } from "@/lib/api";
describe("cleanDomain", () => {
  it("normalizes and validates", () => {
    expect(cleanDomain("https://www.Cursor.com/pricing")).toBe("cursor.com");
    expect(cleanDomain("cursor.com")).toBe("cursor.com");
    expect(cleanDomain("localhost")).toBeNull();
    expect(cleanDomain("a b.com")).toBeNull();
    expect(cleanDomain("127.0.0.1:8080")).toBeNull();
  });
});
