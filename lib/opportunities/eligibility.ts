import type { FounderProfile, Opportunity } from "@/lib/types";

const STUDENT_RE = /students? only|college students?|currently enrolled|undergraduate|engineering students/i;

export interface EligibilityResult { rejected: boolean; reason?: string; flags: string[] }

export function checkEligibility(o: Opportunity, now: Date, profile?: Pick<FounderProfile, "isStudentFounder">): EligibilityResult {
  const flags = new Set(o.flags);
  if (STUDENT_RE.test(`${o.title} ${o.themes.join(" ")}`)) flags.add("student_only");
  if (o.mode !== "online" && o.lat == null) flags.add("location_unknown");
  void profile; // student_only is shown as a flag either way; the founder decides.

  const t = now.getTime();
  const deadline = o.deadlineAt ? Date.parse(o.deadlineAt) : undefined;
  const start = o.startAt ? Date.parse(o.startAt) : undefined;
  const end = o.endAt ? Date.parse(o.endAt) : undefined;
  let reason: string | undefined;
  if (flags.has("invite_only")) reason = "invite only";
  else if (deadline !== undefined && deadline < t + 24 * 3600_000) reason = "deadline passed or too close";
  else if (deadline === undefined && end !== undefined && end < t) reason = "already ended";
  else if (start !== undefined && start > t + 180 * 86_400_000) reason = "too far in the future";
  return { rejected: !!reason, reason, flags: [...flags] };
}
