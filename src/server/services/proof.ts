import { and, eq, gte, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { nozzles, proofEvents, readings, outlets } from '@/db/schema';
import { bandFor, computeLevel, type Band, type ProofEvent } from '@/lib/rules';
import { claimLabel, claimSentence, type Level } from '@/lib/claims';
import { addDays, todayIST } from '@/lib/dates';

export interface NozzleProof { id: string; number: number; fuel: string; tank: string; level: Level; levelLabel: string; date: string | null; sentence: string; why: string; next: string; band?: Band; bandReason?: string; avg3?: number | null; latest?: number | null; history?: { date: string; short: number }[] }
export interface OutletProof { nozzles: NozzleProof[]; level: Level; date: string | null; label: string; sentence: string }

/** withBands=true is for dealers and officers only; bands are never in public payloads. */
export async function proofFor(outletIds: string[], withBands = false): Promise<Map<string, OutletProof>> {
  const out = new Map<string, OutletProof>();
  if (!outletIds.length) return out;
  const nz = await db.select().from(nozzles).where(inArray(nozzles.outletId, outletIds));
  const ev = await db.select().from(proofEvents).where(inArray(proofEvents.outletId, outletIds));
  const rd = withBands ? await db.select().from(readings).where(and(inArray(readings.outletId, outletIds), gte(readings.date, addDays(todayIST(), -29)))) : [];
  for (const id of outletIds) {
    const ns = nz.filter((n) => n.outletId === id).sort((a, b) => a.number - b.number).map((n): NozzleProof => {
      const events: ProofEvent[] = ev.filter((e) => e.nozzleId === n.id).map((e) => ({ kind: e.kind, date: e.date, mlOff: e.mlOff ?? 0, expires: e.expires ?? '' }) as ProofEvent);
      const r = computeLevel(events);
      const base: NozzleProof = { id: n.id, number: n.number, fuel: n.fuel, tank: n.tank, level: r.level, levelLabel: claimLabel(r.level), date: r.date, sentence: claimSentence(n.number, r.level, r.date), why: r.why, next: r.next };
      if (withBands) {
        const hist = rd.filter((x) => x.nozzleId === n.id).map((x) => ({ date: x.date, short: x.short })).sort((a, b) => a.date.localeCompare(b.date));
        const b = bandFor(hist);
        Object.assign(base, { band: b.band, bandReason: b.reason, avg3: b.avg3, latest: b.latest, history: hist });
      }
      return base;
    });
    const level = (ns.length ? Math.min(...ns.map((n) => n.level)) : 0) as Level;
    const lowest = ns.filter((n) => n.level === level);
    const dates = lowest.map((n) => n.date).filter(Boolean) as string[];
    const date = dates.length ? dates.sort()[0] : null;
    out.set(id, { nozzles: ns, level, date, label: claimLabel(level), sentence: ns.length ? `Lowest nozzle: ${claimLabel(level)}${date ? `, ${new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''}` : 'No nozzles' });
  }
  return out;
}
export async function outletIdByCode(code: string) {
  const [o] = await db.select().from(outlets).where(eq(outlets.code, code));
  return o ?? null;
}
