import type { VigieDB } from "@/lib/db";

/** What a reviewer has done so far in the demo workspace, read from the data itself (so the checklist ticks by itself). */
export interface JudgeProgress { scans: number; decided: number; fired: number; settled: number; putBack: number }
export const NO_PROGRESS: JudgeProgress = { scans: 0, decided: 0, fired: 0, settled: 0, putBack: 0 };

export async function judgePathProgress(db: VigieDB): Promise<JudgeProgress> {
  const [scans, decided, fired, settled, putBack] = await Promise.all([
    db.runs.filter((r) => r.status === "done").count(), // `status` is not an index of `runs`, so filter instead of where()
    db.beliefs.count(),
    db.tripwires.where("status").equals("fired").count(),
    db.beliefs.filter((b) => b.outcome != null).count(),
    db.rejections.filter((r) => r.overturned).count(),
  ]);
  return { scans, decided, fired, settled, putBack };
}
