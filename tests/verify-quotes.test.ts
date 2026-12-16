// Quotes the founder sees must be verbatim. Models copy the prompt's own line-break marker into a quote; that must not make a
// correct quote fail, and it must never let an invented one through.
import { describe, expect, it } from "vitest";
import { tidyQuote, verifyQuote } from "@/lib/engine/verify";

const page = ["Pro", "$25 /month", "Everything in Hobby, plus unlimited completions", "Teams", "$48 /month per user", "Footer links", "Annual billing saves 15%"];

describe("verifyQuote", () => {
  it("still needs a verbatim quote of 12+ characters", () => {
    expect(verifyQuote("Everything in Hobby, plus unlimited completions", page)).toBe(true);
    expect(verifyQuote("Everything in Hobby, plus unlimited refunds", page)).toBe(false);
    expect(verifyQuote("$25", page)).toBe(false);
  });
  it("accepts a short quote only when it is a whole line with a number in it (a price line)", () => {
    expect(verifyQuote("$25 /month", page)).toBe(true);
    expect(verifyQuote("$25 / month.", ["Pro", "$25 / month"])).toBe(true);
    expect(verifyQuote("$25", page)).toBe(false); // a fragment of a line
    expect(verifyQuote("Teams", page)).toBe(false); // a whole line, but no number
    expect(verifyQuote("$99 /month", page)).toBe(false); // not on the page
    expect(verifyQuote("15%", ["15%"])).toBe(false); // too short to mean anything on its own
  });
  it("accepts a bare price that is a whole line (QuickBooks prints its list price as \"$38\" on its own line)", () => {
    const qb = ["Simple Start", "See profit & loss in real time", "$38", "$19 /mo", "50% off for 3 months*"];
    expect(verifyQuote("$38", qb)).toBe(true);
    expect(verifyQuote("$19", qb)).toBe(false); // a fragment of "$19 /mo"
    expect(verifyQuote("$46", qb)).toBe(false); // not on the page
    expect(verifyQuote("38", ["38"])).toBe(false); // no currency: too short
  });
  it("accepts consecutive lines copied with the prompt's ⏎ marker", () => {
    expect(verifyQuote("$25 /month ⏎ Everything in Hobby, plus unlimited completions ⏎ Teams ⏎ $48 /month per user", page)).toBe(true);
  });
  it("accepts an excerpt whose pieces are verbatim and in order (hunk break ⏎⏎ or …)", () => {
    expect(verifyQuote("$48 /month per user ⏎⏎ Annual billing saves 15%", page)).toBe(true);
    expect(verifyQuote("Everything in Hobby, plus unlimited completions … Annual billing saves 15%", page)).toBe(true);
  });
  it("rejects pieces out of order, or any piece that is invented or too short", () => {
    expect(verifyQuote("Annual billing saves 15% ⏎⏎ $48 /month per user", page)).toBe(false);
    expect(verifyQuote("$48 /month per user ⏎⏎ Annual billing saves 90%", page)).toBe(false);
    expect(verifyQuote("$48 /month per user ⏎⏎ Teams", page)).toBe(false);
  });
  it("does not accept a ⏎-joined quote whose lines are not adjacent on the page", () => {
    expect(verifyQuote("$25 /month ⏎ Annual billing saves 15%", page)).toBe(false);
  });
});

describe("tidyQuote", () => {
  it("turns the marker into plain text for the founder", () => {
    expect(tidyQuote("$25 /month ⏎ Teams ⏎⏎ Annual billing saves 15%")).toBe("$25 /month Teams … Annual billing saves 15%");
  });
});
