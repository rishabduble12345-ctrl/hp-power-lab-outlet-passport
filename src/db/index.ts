import * as schema from './schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type G = typeof globalThis & { __db?: NodePgDatabase<typeof schema>; __dbKind?: 'pg' | 'pglite'; __pglite?: any; __ready?: Promise<void> };
const g = globalThis as G;

function make(): NodePgDatabase<typeof schema> {
  const url = process.env.DATABASE_URL;
  if (url) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require('pg');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require('drizzle-orm/node-postgres');
    const ssl = /sslmode=disable|localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false };
    g.__dbKind = 'pg';
    return drizzle(new Pool({ connectionString: url, ssl, max: 10 }), { schema });
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require('@electric-sql/pglite');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require('drizzle-orm/pglite');
  const dir = process.env.PGLITE_DIR ?? 'memory://';
  g.__pglite = new PGlite(dir === 'memory://' ? undefined : dir);
  g.__dbKind = 'pglite';
  return drizzle(g.__pglite, { schema });
}
export const getDb = () => (g.__db ??= make());
export const db: NodePgDatabase<typeof schema> = new Proxy({} as any, { get: (_t, k) => (getDb() as any)[k] });
export const dbKind = () => (getDb(), g.__dbKind);
export { schema };

export async function migrateDb() {
  const d = getDb() as any;
  if (g.__dbKind === 'pg') {
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    await migrate(d, { migrationsFolder: './drizzle' });
  } else {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    await migrate(d, { migrationsFolder: './drizzle' });
  }
}
/** Migrate + seed once per process; every API call awaits it. */
export function ready(): Promise<void> {
  return (g.__ready ??= (async () => {
    await migrateDb();
    const { seedIfEmpty } = await import('../server/seed');
    await seedIfEmpty();
    const { purgeOldFiles } = await import('../server/services/bills');
    await purgeOldFiles().catch(() => {});
    setInterval(() => purgeOldFiles().catch(() => {}), 24 * 3600_000).unref?.();
    // Nightly demo reset at 21:00 UTC (02:30 IST), DEMO_MODE only. Checked hourly; runs at most once per UTC day.
    let lastReset = '';
    setInterval(async () => {
      const now = new Date(); const day = now.toISOString().slice(0, 10);
      if (now.getUTCHours() !== 21 || lastReset === day) return;
      lastReset = day;
      try { const { resetDemoData } = await import('../server/seed'); await resetDemoData(); } catch (e) { console.error('[demo] reset failed', e); }
    }, 3600_000).unref?.();
  })().catch((e) => { g.__ready = undefined; throw e; }));
}
