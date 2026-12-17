// Dated entries on a changelog or blog page ("December 3, 2026", "Dec 7, 2026 · Changelog", "2026-12-03").
// A first scan has nothing to compare with, but a changelog dates its own entries: the entries dated in the
// last few weeks are what the rival shipped lately. Removing them gives the page as it stood before them,
// so the normal diff, filters, AI read and quote check run on a real change the first time a founder scans.

// English and French month names ("December", "Dec", "décembre", "déc.", "juil.").
const MON = "(jan(?:uary|vier|v)?|feb(?:ruary)?|f[ée]vr?(?:ier)?|mar(?:ch|s)?|apr(?:il)?|avr(?:il)?|may|mai|june?|juin|july?|juil(?:let)?|aug(?:ust)?|ao[uû]t|sep(?:t(?:ember|embre)?)?|oct(?:ober|obre)?|nov(?:ember|embre)?|d[ée]c(?:ember|embre)?)";
// Optional lead-in: "Published", "Released on", "Publié le", a version ("v2.3 ·", "3.8 —"), a weekday ("Tuesday,", "mardi").
const LEAD = "^(?:(?:published|released|updated|posted|shipped|publi[ée]|mis [àa] jour|sorti)(?:\\s+(?:on|le))?\\s+)?(?:le\\s+)?(?:v?\\d+(?:\\.\\d+){1,2}\\s*[·•|:–—-]\\s*)?(?:(?:mon|tue|wed|thu|fri|sat|sun|lun|mar|mer|jeu|ven|sam|dim)[a-z]*,?\\s+)?";
const MDY = new RegExp(`${LEAD}${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)\\b`, "i");
const DMY = new RegExp(`${LEAD}(\\d{1,2})(?:st|nd|rd|th|er)?\\s+${MON}\\.?,?\\s+(20\\d\\d)\\b`, "i");
const ISO = new RegExp(`${LEAD}(20\\d\\d)-(\\d\\d)-(\\d\\d)\\b`, "i");
/** A heading is short; a long line that mentions a date is a sentence ("… will be removed on December 1, 2026"). */
const MAX_HEADING = 90;
/** An entry never runs past this many lines, so the page's footer is not swallowed by the last entry. */
const MAX_ENTRY_LINES = 25;

/** Link labels that sit next to an entry's date: never its title. */
const LINK_WORDS = /^(read( more| post| article)?|learn more|see (more|details|all)|view( all| post)?|more|details|continue reading|lire( la suite)?|en savoir plus|voir( plus)?|new|nouveau|[→›»]+)$/i;
const utc = (y: number, m: number, d: number) => (m >= 0 && m < 12 && d >= 1 && d <= 31 ? new Date(Date.UTC(y, m, d)) : null);
const MONTHS: Record<string, number> = { jan: 0, feb: 1, fev: 1, mar: 2, apr: 3, avr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, aou: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/** Month index from an English or French name: "juin" is June and "juil." July, which three letters cannot tell apart. */
const mon = (s: string) => {
  const m = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return m.startsWith("juin") ? 5 : m.startsWith("juil") ? 6 : (MONTHS[m.slice(0, 3)] ?? -1);
};

/** The date a heading line starts with, or null when the line is not a dated heading. */
export function headingDate(line: string): Date | null {
  const l = line.trim();
  if (!l || l.length > MAX_HEADING) return null;
  let m = MDY.exec(l);
  if (m) return utc(+m[3], mon(m[1]), +m[2]);
  m = DMY.exec(l);
  if (m) return utc(+m[3], mon(m[2]), +m[1]);
  m = ISO.exec(l);
  if (m) return utc(+m[1], +m[2] - 1, +m[3]);
  return null;
}

export interface DatedEntry { date: string; start: number; end: number; title: string }

/** Every dated entry on the page, in page order: a dated heading and the lines up to the next one. */
export function datedEntries(lines: string[]): DatedEntry[] {
  const heads: { i: number; d: Date }[] = [];
  lines.forEach((l, i) => { const d = headingDate(l); if (d) heads.push({ i, d }); });
  return heads.map((h, k) => {
    const end = Math.min(k + 1 < heads.length ? heads[k + 1].i : lines.length, h.i + 1 + MAX_ENTRY_LINES);
    // The entry's title: the heading's own words after the date, else the next non-empty line.
    const own = lines[h.i].replace(MDY, "").replace(DMY, "").replace(ISO, "").replace(/^[\s·•|:–—-]+/, "").trim();
    const title = (own.length >= 12 ? own : lines.slice(h.i + 1, end).find((x) => x.trim().length >= 3 && !LINK_WORDS.test(x.trim())) ?? "").trim().slice(0, 140);
    return { date: h.d.toISOString().slice(0, 10), start: h.i, end, title };
  });
}

export interface RecentBaseline { prevLines: string[]; entries: DatedEntry[]; since: string }

/**
 * The page as it stood `days` ago, rebuilt by removing the entries dated since then (at most `max`, newest first).
 * Null when nothing on the page is dated in that window, or when the page does not date its entries.
 */
export function recentBaseline(lines: string[], now: Date, opts: { days?: number; max?: number } = {}): RecentBaseline | null {
  const days = opts.days ?? 30, max = opts.max ?? 6;
  const since = new Date(now.getTime() - days * 86_400_000);
  const soon = now.getTime() + 2 * 86_400_000; // a page in another time zone can be a day ahead
  const all = datedEntries(lines);
  if (all.length < 2) return null; // one date on a page is not a changelog
  const recent = all
    .filter((e) => { const t = Date.parse(e.date); return t >= since.getTime() - 86_400_000 && t <= soon; })
    .sort((a, b) => b.date.localeCompare(a.date) || a.start - b.start)
    .slice(0, max);
  if (!recent.length) return null;
  const drop = new Set<number>();
  for (const e of recent) for (let i = e.start; i < e.end; i++) drop.add(i);
  const prevLines = lines.filter((_, i) => !drop.has(i));
  if (prevLines.length === lines.length) return null;
  return { prevLines, entries: recent.sort((a, b) => a.start - b.start), since: since.toISOString() };
}
