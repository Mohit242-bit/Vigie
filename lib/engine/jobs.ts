import type { JobDelta, JobPosting } from "@/lib/types";
import jobFunctions from "@/data/lexicons/jobFunctions.json";
import aliases from "@/data/geo/aliases.json";

const FUNC_RES = jobFunctions.map((f) => ({ fn: f.function, re: new RegExp(f.pattern, "i") }));

export function classifyFunction(title: string): string {
  return FUNC_RES.find((f) => f.re.test(title))?.fn ?? "other";
}

const US_STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));

/** Country ISO code from a free-text location. "City, ST" is read as a US state (CA = California, not Canada). */
export function countryOf(location: string): string | undefined {
  const parts = location.split(/,|\s-\s|\|/).map((s) => s.trim()).filter(Boolean);
  const last = parts.at(-1);
  if (!last) return undefined;
  const map = aliases.countries as Record<string, string>;
  const byName = map[last.toLowerCase()];
  if (byName) return byName;
  if (parts.length >= 2 && US_STATES.has(last.toUpperCase()) && last === last.toUpperCase()) return "US";
  return undefined;
}

function mk(id: string, title: string, location: string, url: string, postedAt?: string): JobPosting {
  return { id, title, location, country: countryOf(location), function: classifyFunction(title), postedAt, url };
}

// ---- ATS mappers (shapes verified 2026-12-16) ----
export function mapGreenhouse(json: { jobs?: { id: number | string; title: string; location?: { name?: string }; updated_at?: string; absolute_url?: string }[] }): JobPosting[] {
  return (json.jobs ?? []).map((j) => mk(String(j.id), j.title, j.location?.name ?? "", j.absolute_url ?? "", j.updated_at));
}
export function mapLever(json: { id: string; text: string; categories?: { location?: string }; createdAt?: number; hostedUrl?: string }[]): JobPosting[] {
  return (Array.isArray(json) ? json : []).map((j) => mk(j.id, j.text, j.categories?.location ?? "", j.hostedUrl ?? "", j.createdAt ? new Date(j.createdAt).toISOString() : undefined));
}
export function mapAshby(json: { jobs?: { id: string; title: string; location?: string; publishedAt?: string; jobUrl?: string }[] }): JobPosting[] {
  return (json.jobs ?? []).map((j) => mk(j.id, j.title, j.location ?? "", j.jobUrl ?? "", j.publishedAt));
}

export function jobDelta(prev: JobPosting[], next: JobPosting[]): JobDelta {
  const prevIds = new Set(prev.map((j) => j.id));
  const nextIds = new Set(next.map((j) => j.id));
  const added = next.filter((j) => !prevIds.has(j.id));
  const removed = prev.filter((j) => !nextIds.has(j.id));
  const byFunction: Record<string, number> = {};
  for (const j of added) byFunction[j.function] = (byFunction[j.function] ?? 0) + 1;
  const prevCountries = new Set(prev.map((j) => j.country).filter(Boolean));
  const newCountries = [...new Set(added.map((j) => j.country).filter((c): c is string => !!c && !prevCountries.has(c)))];
  return { added, removed, byFunction, newCountries };
}

/** Serialize a job list to snapshot lines "{id}\t{title}\t{location}", sorted. */
export const jobsToLines = (jobs: JobPosting[]) => jobs.map((j) => `${j.id}\t${j.title}\t${j.location}`).sort();

export const jobHunkLines = (d: JobDelta) => [
  ...d.added.map((j) => `+ [${j.function}] ${j.title}, ${j.location}`),
  ...d.removed.map((j) => `- [${j.function}] ${j.title}, ${j.location}`),
];
