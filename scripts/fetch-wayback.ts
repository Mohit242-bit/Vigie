// Step 1-3 of the replay builder: list + download archived pages into .cache/wayback. Resumable. Run: npx tsx scripts/fetch-wayback.ts
import fs from "node:fs";
import { listCaptures, downsample, fetchRaw, WaybackBlocked } from "./wayback";

interface Cfg { from: string; to: string; maxSnapshotsPerSource: number; rivals: { id: string; sources: { id: string; url: string }[] }[] }

async function main() {
  const cfg = JSON.parse(fs.readFileSync("scripts/replay.config.json", "utf8")) as Cfg;
  let total = 0, done = 0, failed = 0;
  const plan: { id: string; url: string; caps: Awaited<ReturnType<typeof listCaptures>> }[] = [];
  for (const r of cfg.rivals) for (const s of r.sources) {
    const all = await listCaptures(s.url, cfg.from, cfg.to, s.id);
    const caps = downsample(all, cfg.maxSnapshotsPerSource);
    console.log(`${s.id}: ${all.length} distinct captures → ${caps.length} selected`);
    plan.push({ id: s.id, url: s.url, caps });
    total += caps.length;
  }
  for (let pass = 1; pass <= 3; pass++) {
    done = 0; failed = 0;
    for (const p of plan) for (const c of p.caps) {
      try {
        const { html, fromCache } = await fetchRaw(c);
        if (!html) failed++;
        done++;
        if (!fromCache && done % 10 === 0) console.log(`  pass ${pass}: ${done}/${total} (${failed} failed)`);
      } catch (e) {
        if (e instanceof WaybackBlocked) {
          console.error("\nWayback blocked this client (429). Stopping so we do not hammer their servers.\n" +
            "Progress is cached in .cache/wayback; wait (hours, or a day) and re-run later. Do not lower the delays and do not route around the block.");
          process.exit(2);
        }
        failed++; done++;
        console.log(`  failed ${p.id} ${c.timestamp}: ${(e as Error).message}`);
      }
    }
    if (!failed) break;
  }
  console.log(`fetch complete: ${done}/${total}, failed ${failed}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
