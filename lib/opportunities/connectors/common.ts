import presets from "@/data/presets.json";
import type { OppKind } from "@/lib/types";

export const toUsd = (amount: number, currency: string) => amount * ((presets.fxToUsd as Record<string, number>)[currency.toUpperCase()] ?? 0);

export const PITCH_RE = /pitch|b-?plan|business plan|startup|ideathon|e-?summit|incubat|accelerat|demo day|investor|\bvc\b/i;

/** Parse "1,50,000" / "120,000" / "7.800" style digits to a number. */
export const parseDigits = (s: string) => Number(s.replace(/[^\d.]/g, "")) || 0;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthIdx = (m: string) => MONTHS.indexOf(m.slice(0, 3).toLowerCase());

/**
 * Devpost "submission_period_dates" → ISO start and end.
 * Handles "Oct 27 - Dec 22, 2026", "Dec 20, 2026 - Jan 5, 2027", "Dec 5 - 19, 2026".
 */
export function parseDevpostDates(s: string): { startAt?: string; endAt?: string } {
  const parts = s.split(/\s+-\s+|\s*[–—]\s*/);
  if (parts.length !== 2) return {};
  const end = parts[1].match(/^(?:([A-Za-z]{3,9})\s+)?(\d{1,2}),\s*(\d{4})$/);
  if (!end) return {};
  const left = parts[0].match(/^([A-Za-z]{3,9})\s+(\d{1,2})(?:,\s*(\d{4}))?$/);
  if (!left) return {};
  const endYear = Number(end[3]);
  const startMonth = monthIdx(left[1]);
  const endMonth = end[1] ? monthIdx(end[1]) : startMonth;
  if (startMonth < 0 || endMonth < 0) return {};
  const startYear = left[3] ? Number(left[3]) : startMonth > endMonth ? endYear - 1 : endYear;
  const iso = (y: number, m: number, d: number, endOfDay = false) => new Date(Date.UTC(y, m, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0)).toISOString();
  return { startAt: iso(startYear, startMonth, Number(left[2])), endAt: iso(endYear, endMonth, Number(end[2]), true) };
}

export function kindFromText(text: string): OppKind {
  if (/hackathon|hackfest|buildathon/i.test(text)) return "hackathon";
  if (/demo day/i.test(text)) return "demo_day";
  if (/accelerator|incubat/i.test(text)) return "accelerator";
  if (/grant|call for (projects|proposals)|appel/i.test(text)) return "grant";
  if (/pitch|investor|ideathon|b-?plan|business plan|startup (competition|contest)/i.test(text)) return "pitch_competition";
  if (/summit|conference|conclave|expo|congress/i.test(text)) return "conference";
  if (/meetup|mixer|networking|workshop|fireside/i.test(text)) return "meetup";
  if (/competition|contest|challenge|case/i.test(text)) return "competition";
  return "other";
}
