// When every free model is only *paced* (a tokens-per-minute window, a per-minute request cap), the gateway says how long until a
// slot frees up. Waiting a few seconds for it beats dropping to plain rules; waiting minutes does not (the founder is watching).
export const PACED_WAIT_MAX_S = 20;
export const PACED_RETRIES = 2;

export function pacedWait(r: { ok: boolean; retryAfterSec?: number }, attempt: number, maxS = PACED_WAIT_MAX_S, retries = PACED_RETRIES): number | null {
  if (r.ok || !r.retryAfterSec || r.retryAfterSec > maxS || attempt >= retries) return null;
  return r.retryAfterSec + 1;
}
