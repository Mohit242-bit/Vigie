import { describe, it, expect } from "vitest";
import { extractLines } from "@/lib/engine/extract";
import { normalizeLine, normalizeLines } from "@/lib/engine/normalize";
import { checkQuality } from "@/lib/engine/quality";
import { diffSnapshots, changeId } from "@/lib/engine/diff";
import { parseUnifiedDiff } from "@/lib/engine/unifiedDiff";
import { verifyQuote, claimTrace } from "@/lib/engine/verify";
import { prescore, keywordHits } from "@/lib/engine/prescore";

describe("normalize/extract", () => {
  it("removes script/style/nav/footer and keeps content", () => {
    const html = `<html><body><nav>Home Pricing</nav><script>var a=1</script><style>p{}</style><h1>Pricing</h1><p>Pro <span>$20</span><span>/month</span></p><footer>© 2025 Acme</footer></body></html>`;
    const lines = extractLines(html);
    expect(lines).toContain("Pricing");
    expect(lines.some((l) => l.includes("$20/month") || l.includes("$20 /month") || l.includes("$20"))).toBe(true);
    expect(lines.join(" ")).not.toMatch(/var a=1|©|Home/);
  });
  it("collapses whitespace, NFKC, zero-width and curly quotes", () => {
    expect(normalizeLine("  It’s​   “fine”  – ok ")).toBe("It's \"fine\" - ok");
  });
  it("replaces '3 hours ago' and drops cookie lines", () => {
    const out = normalizeLines(["Updated 3 hours ago", "We use cookies to improve", "Pro $20/month"]);
    expect(out).toEqual(["Updated <time-ago>", "Pro $20/month"]);
  });
  it("sorts JSON keys deterministically", () => {
    const a = extractLines('{"b":1,"a":{"d":2,"c":3}}', "application/json");
    const b = extractLines('{"a":{"c":3,"d":2},"b":1}', "application/json");
    expect(a).toEqual(b);
  });
});

describe("quality gate", () => {
  const ok = Array.from({ length: 30 }, (_, i) => `Line number ${i} with enough text to pass`);
  it("rejects short", () => expect(checkQuality(["hi"], "blog").reason).toBe("too_short"));
  it("rejects RSC payload", () => expect(checkQuality([...ok, '1:"$Sreact.fragment"'], "blog").reason).toBe("rsc_payload"));
  it("rejects bot challenge", () => expect(checkQuality([...ok, "Just a moment..."], "blog").reason).toBe("bot_challenge"));
  it("rejects 404 shell", () => expect(checkQuality(["404", ...ok.slice(0, 12), "x".repeat(200)], "blog").reason).toBe("not_found"));
  it("pricing page without prices/plan words", () => expect(checkQuality(ok, "pricing").reason).toBe("no_pricing_content"));
  it("accepts pricing page with prices", () => expect(checkQuality([...ok, "Pro $20/month"], "pricing").valid).toBe(true));
});

describe("diff", () => {
  const a = ["one", "two", "three", "four", "five", "six", "seven"];
  it("modified hunk with context", () => {
    const h = diffSnapshots(a, ["one", "two", "three", "fourteen", "five", "six", "seven"]);
    expect(h).toHaveLength(1);
    expect(h[0].before).toEqual(["four"]);
    expect(h[0].after).toEqual(["fourteen"]);
    expect(h[0].contextBefore).toEqual(["two", "three"]);
    expect(h[0].contextAfter).toEqual(["five", "six"]);
  });
  it("added and removed", () => {
    expect(diffSnapshots(["a"], ["a", "b"])[0].after).toEqual(["b"]);
    expect(diffSnapshots(["a", "b"], ["a"])[0].before).toEqual(["b"]);
  });
  it("ignores cosmetic-only changes", () => {
    expect(diffSnapshots(["Pro plan"], ["pro  plan!"])).toHaveLength(0);
  });
  it("merges close hunks, separates far ones", () => {
    const far = Array.from({ length: 20 }, (_, i) => `l${i}`);
    const mod = far.map((l, i) => (i === 2 || i === 15 ? l + "x" : l));
    expect(diffSnapshots(far, mod)).toHaveLength(2);
  });
  it("change id is deterministic", async () => {
    expect(await changeId("s", "p", "n")).toBe(await changeId("s", "p", "n"));
    expect(await changeId("s", "p", "n")).toMatch(/^ch_[0-9a-f]{12}$/);
  });
});

describe("unified diff parser", () => {
  const sample = `### Privacy Policy - https://example.com/privacy
uuid: 3f2a... | 2026-10-01T00:00:00Z -> 2026-10-05T10:02:11Z | 1 change
--- 2026-10-01T00:00:00Z
+++ 2026-10-05T10:02:11Z
@@ -2,3 +2,3 @@
 We may share data with
-our payment processor.
+our payment processor and advertising partners.
 Outro
`;
  it("parses one hunk", () => {
    const h = parseUnifiedDiff(sample);
    expect(h).toHaveLength(1);
    expect(h[0].before).toEqual(["our payment processor."]);
    expect(h[0].after).toEqual(["our payment processor and advertising partners."]);
    expect(h[0].contextBefore).toEqual(["We may share data with"]);
    expect(h[0].contextAfter).toEqual(["Outro"]);
  });
  it("treats '---' inside a hunk as removed content", () => {
    const h = parseUnifiedDiff("@@ -1 +1 @@\n----\n+++++\n");
    expect(h[0].before).toEqual(["---"]);
    expect(h[0].after).toEqual(["++++"]);
  });
});

describe("verify", () => {
  const hay = ["Pro includes at least $20 of agent model inference at API prices per month."];
  it("exact + tolerant of quotes/whitespace/case", () => {
    expect(verifyQuote("Pro includes at least $20 of agent model inference", hay)).toBe(true);
    expect(verifyQuote("pro  includes AT least $20 of agent model inference", hay)).toBe(true);
  });
  it("rejects paraphrase and too-short", () => {
    expect(verifyQuote("Pro gives you twenty dollars of inference credit", hay)).toBe(false);
    expect(verifyQuote("Pro inc", hay)).toBe(false);
  });
  it("claimTrace requires words and numbers in evidence", () => {
    const ev = ["Hiring Senior Backend Engineer, 12 open roles"];
    expect(claimTrace("Saw you are hiring a Senior Backend Engineer.", ev, "code review tool")).toBe(true);
    expect(claimTrace("Saw you raised 50 million dollars.", ev, "code review tool")).toBe(false);
    expect(claimTrace("Saw 13 open roles.", ev, "")).toBe(false);
  });
});

describe("prescore", () => {
  const base = { planChanges: [], keywordHits: [] as string[] };
  it("price change scores high", () => {
    const r = prescore({ ...base, sourceType: "pricing", hunks: [{ before: ["Pro $20"], after: ["Pro $24"], contextBefore: [], contextAfter: [] }],
      priceChanges: [{ plan: "Pro", kind: "changed", pct: 20 }] });
    expect(r.score).toBeGreaterThanOrEqual(7);
  });
  it("typo-only is low", () => {
    const r = prescore({ ...base, sourceType: "blog", hunks: [{ before: ["Our platfrom is fast and reliable"], after: ["Our platform is fast and reliable"], contextBefore: [], contextAfter: [] }], priceChanges: [] });
    expect(r.score).toBeLessThan(2.5);
    expect(r.reason).toBe("minor wording change");
  });
  it("currency variant is low", () => {
    const r = prescore({ ...base, sourceType: "pricing", hunks: [{ before: ["Pro $20"], after: ["Pro €18"], contextBefore: [], contextAfter: [] }], priceChanges: [{ plan: "*", kind: "currency_variant" }] });
    expect(r.score).toBeLessThan(2.5);
    expect(r.reason).toBe("currency/locale variant");
  });
  it("keyword hits use word boundaries on added lines", () => {
    const hits = keywordHits([{ before: [], after: ["Now with SSO and industrial strength"], contextBefore: [], contextAfter: [] }]);
    expect(hits).toContain("sso");
    expect(hits).not.toContain("trial");
  });
});

describe("extract: inline elements stay separated", () => {
  it("does not fuse sibling spans", () => {
    const lines = extractLines("<body><div><span>Free</span><span>$0</span><span>/month</span><a>Get started</a></div></body>");
    expect(lines.join("\n")).toBe("Free $0 /month Get started");
  });
});

import { addedLines } from "@/lib/engine/diff";
describe("addedLines / keyword hits ignore unchanged lines inside merged hunks", () => {
  it("excludes lines present on both sides", () => {
    const prev = ["a1", "keep unlimited agent text", "b1"];
    const next = ["a2", "keep unlimited agent text", "b2"];
    const h = diffSnapshots(prev, next);
    expect(h).toHaveLength(1);
    expect(h[0].after).toContain("keep unlimited agent text");
    expect(addedLines(h[0])).toEqual(["a2", "b2"]);
    expect(keywordHits(h)).toEqual([]);
  });
});
