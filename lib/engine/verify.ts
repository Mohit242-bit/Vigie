export function normForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/⏎/g, " ")
    .replace(/\s+/g, " ")
    // Page text keeps the gaps between inline tags ("Documents , a simple way", "( beta )"); a model writes "Documents, a simple way".
    .replace(/ ([,.;:!?)\]])/g, "$1")
    .replace(/([(\[]) /g, "$1")
    .replace(/^[\s.,;:!?"'()\[\]-]+|[\s.,;:!?"'()\[\]-]+$/g, "")
    .trim();
}

/**
 * The prompts show the model the changed lines joined with " ⏎ " (and separate hunks with " ⏎⏎ "), and models often copy that marker into
 * a quote. Show it to the founder as an ordinary excerpt: a line break becomes a space, a hunk break an ellipsis.
 */
export const tidyQuote = (q: string) => q.replace(/\s*⏎\s*⏎\s*/g, " … ").replace(/\s*⏎\s*/g, " ").trim();

/**
 * True iff the quote is 12-300 chars (after normalization) and appears verbatim in the haystack. An excerpt joined with "…" (or "...")
 * is accepted when every piece is itself verbatim (12+ chars) and the pieces appear in the same order: still nothing invented.
 * A shorter quote counts only when it is a whole line of the page with a number in it: pricing pages put "$24 / month" on its own
 * line, and that line is the fact. A bare price line ("$38", as on QuickBooks' pricing page) counts from 3 characters. A fragment
 * of a longer line ("$24" out of "$24 / month") or a short line without a number ("Pro") still does not count.
 */
export function verifyQuote(quote: string, haystackLines: string[]): boolean {
  const hay = normForMatch(haystackLines.join("\n"));
  const whole = normForMatch(quote);
  if (whole.length >= 12 && whole.length <= 300 && hay.includes(whole)) return true;
  const shortest = /[$€£₹¥]/.test(whole) ? 3 : 4;
  if (whole.length >= shortest && whole.length < 12 && /\d/.test(whole) && haystackLines.some((l) => normForMatch(l) === whole)) return true;
  const pieces = quote.split(/⏎\s*⏎|…|\.{3}/).map(normForMatch).filter(Boolean);
  if (pieces.length < 2 || pieces.some((p) => p.length < 12) || pieces.join(" ").length > 300) return false;
  let from = 0;
  for (const p of pieces) {
    const i = hay.indexOf(p, from);
    if (i < 0) return false;
    from = i + p.length;
  }
  return true;
}

const STOP = new Set(("a an and are as at be by for from has have i in is it its of on or that the their this to was we with you your our us they them he she not but if so than then there these those which who whom will would can could should may might also just about into over under more most very").split(" "));

function contentWords(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9$€£₹%.]+/g) ?? [])
    .map((w) => w.replace(/^[.]+|[.]+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

/**
 * A sentence is "supported" iff >=50% of its content words occur in evidence ∪ productText
 * AND every number in the sentence appears in the evidence.
 */
export function claimTrace(sentence: string, evidence: string[], productText: string): boolean {
  const words = contentWords(sentence);
  if (!words.length) return false;
  const pool = new Set(contentWords(evidence.join(" ") + " " + productText));
  const hit = words.filter((w) => pool.has(w)).length;
  if (hit / words.length < 0.5) return false;
  const nums = sentence.match(/\d[\d,.]*/g) ?? [];
  const ev = evidence.join(" ");
  return nums.every((n) => ev.includes(n.replace(/[.,]+$/, "")));
}
