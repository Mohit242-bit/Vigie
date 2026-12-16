import noise from "@/data/lexicons/noise.json";

const dropRes = noise.dropLinePatterns.map((p) => new RegExp(p, "i"));
const replaceRes: [RegExp, string][] = noise.replacePatterns.map(([p, r]) => [new RegExp(p, "gi"), r]);

export function normalizeLine(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[​-‍﻿]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalize, drop boilerplate lines, replace volatile tokens, remove consecutive duplicates, cap at 4000 lines. */
export function normalizeLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    let s = normalizeLine(raw);
    if (!s) continue;
    if (dropRes.some((r) => r.test(s))) continue;
    for (const [re, rep] of replaceRes) s = s.replace(re, rep);
    if (out.length && out[out.length - 1] === s) continue;
    out.push(s);
    if (out.length >= 4000) break;
  }
  return out;
}
