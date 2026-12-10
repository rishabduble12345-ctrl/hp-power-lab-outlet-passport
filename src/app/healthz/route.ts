import { sql } from 'drizzle-orm';
import { db, dbKind } from '@/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: dbKind() });
  } catch (e: any) {
    return Response.json({ ok: false, error: 'database unreachable' }, { status: 503 });
  }
}
