import { env } from '../env';
import { resetDemoData } from '../seed';
import { watchtowerAnalyst, fraudTriage, recentRuns } from '../services/agents';
import { z } from 'zod';
import { and, eq, desc, inArray, sql, gte } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { route, ApiError } from '../api';
import type { Role } from '../auth';
import { uid, decrypt, maskPhone } from '../crypto';
import { queue, feedHealth, kpiBoard, randomVisits, rankAll, inputsFor, rankOutlet, scopeCities, inScope, needScope, needOutletScope } from '../services/watch';
import { proofFor } from '../services/proof';
import { addDays, todayIST } from '@/lib/dates';
import { notificationProvider, storage } from '../providers';
import { cleanImage } from '../imaging';
import { budgetStatus } from '../services/rewards';
import { RESET_ML } from '@/lib/rules';

const O: Role[] = ['officer'], T: Role[] = ['testcentre'], A: Role[] = ['admin'];
const audit = (actor: string, action: string, entity: string, entityId: string, data: any = {}) => db.insert(S.audit).values({ id: uid('a_'), actor, action, entity, entityId, data });

// ================= WATCHTOWER (internal) =================
route('GET watchtower/requests', { auth: O, run: async ({ user }) => { const rows = await db.select({ r: S.checkRequests, o: S.outlets }).from(S.checkRequests).innerJoin(S.outlets, eq(S.outlets.id, S.checkRequests.outletId)).where(eq(S.checkRequests.status, 'open')); return { requests: rows.filter(({ o }) => inScope(user!, o.city)).map(({ r, o }) => ({ id: r.id, code: o.code, name: o.name, createdAt: r.createdAt })) }; } });
route('POST watchtower/requests/:id/assign', { auth: O, schema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), run: async ({ p, body, user }) => {
  const [r] = await db.select().from(S.checkRequests).where(eq(S.checkRequests.id, p.id)); if (!r) throw new ApiError(404, 'Request not found'); await needOutletScope(user!, r.outletId);
  const id = uid('vi_'); await db.insert(S.visits).values({ id, outletId: r.outletId, officerId: user!.id, scheduledFor: body.date, status: 'assigned' }); await db.update(S.checkRequests).set({ status: 'assigned' }).where(eq(S.checkRequests.id, r.id)); await audit(user!.id, 'visit.from_request', 'visit', id, { request: r.id }); return { ok: true, visitId: id };
} });
route('GET watchtower/queue', { auth: O, run: async ({ q, user }) => ({ internal: true, scope: scopeCities(user!), alerts: await queue({ cities: scopeCities(user!), region: q.get('region') || undefined, band: q.get('band') || undefined, level: q.get('level') ? Number(q.get('level')) : undefined, status: q.get('status') || 'active' }), note: 'Ranking only says where to look first. Nothing here fines, suspends or shames anyone. A named officer reviews each alert.' }) });
route('POST watchtower/refresh', { auth: O, run: async ({ user }) => { await rankAll(); await audit(user!.id, 'ranking.refresh', 'system', 'all'); return { ok: true }; } });
route('GET watchtower/alerts/:id', { auth: O, run: async ({ p, user }) => {
  const [a] = await db.select().from(S.alerts).where(eq(S.alerts.id, p.id)); if (!a) throw new ApiError(404, 'Alert not found'); await needOutletScope(user!, a.outletId);
  const [o] = await db.select().from(S.outlets).where(eq(S.outlets.id, a.outletId));
  const vs = await db.select().from(S.visits).where(eq(S.visits.alertId, a.id));
  return { alert: a, outlet: { code: o.code, name: o.name, city: o.city }, visits: vs };
} });
route('POST watchtower/alerts/:id/review', { auth: O, schema: z.object({ decision: z.enum(['accept', 'dismiss']), note: z.string().max(400).optional() }), run: async ({ p, user, body }) => {
  const [a] = await db.select().from(S.alerts).where(eq(S.alerts.id, p.id)); if (!a) throw new ApiError(404, 'Alert not found'); await needOutletScope(user!, a.outletId);
  if (a.status !== 'open') throw new ApiError(409, 'This alert has already been reviewed.');
  const status = body.decision === 'accept' ? 'reviewed' : 'dismissed';
  await db.update(S.alerts).set({ status, reviewedBy: user!.name ?? user!.id, reviewedAt: new Date() }).where(eq(S.alerts.id, a.id));
  await audit(user!.id, `alert.${status}`, 'alert', a.id, { note: body.note });
  return { ok: true, status };
} });
route('POST watchtower/alerts/:id/assign', { auth: O, schema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), run: async ({ p, user, body }) => {
  const [a] = await db.select().from(S.alerts).where(eq(S.alerts.id, p.id)); if (!a) throw new ApiError(404, 'Alert not found'); await needOutletScope(user!, a.outletId);
  if (a.status !== 'reviewed') throw new ApiError(409, 'An officer must review the alert before a visit is assigned.');
  const id = uid('vi_');
  await db.insert(S.visits).values({ id, alertId: a.id, outletId: a.outletId, officerId: user!.id, scheduledFor: body.date, status: 'assigned' });
  await db.update(S.alerts).set({ status: 'visit_assigned' }).where(eq(S.alerts.id, a.id));
  await audit(user!.id, 'visit.assigned', 'visit', id, { alert: a.id, date: body.date });
  return { ok: true, visitId: id };
} });
route('GET watchtower/visits', { auth: O, run: async ({ user }) => {
  const rows = (await db.select({ v: S.visits, o: S.outlets }).from(S.visits).innerJoin(S.outlets, eq(S.outlets.id, S.visits.outletId)).orderBy(desc(S.visits.createdAt)).limit(200)).filter(({ o }) => inScope(user!, o.city)).slice(0, 60);
  const nz = await db.select().from(S.nozzles).where(inArray(S.nozzles.outletId, rows.map((r) => r.o.id).concat('none')));
  return { visits: rows.map(({ v, o }) => ({ ...v, code: o.code, name: o.name, city: o.city, nozzles: nz.filter((n) => n.outletId === o.id).sort((a, b) => a.number - b.number).map((n) => ({ id: n.id, number: n.number, fuel: n.fuel })) })) };
} });
const CHECKLIST = ['Seal and calibration plate intact', 'Ran 5 L test on each nozzle with a standard measure', 'Price board matches published price', 'Daily close log on site', 'Water probe checked on each tank'];
route('GET watchtower/checklist', { auth: O, run: async () => ({ items: CHECKLIST }) });
route('POST watchtower/visits/:id/checklist', { auth: O, schema: z.object({ items: z.record(z.string(), z.boolean()) }), run: async ({ p, user, body }) => {
  const [v] = await db.select().from(S.visits).where(eq(S.visits.id, p.id)); if (!v) throw new ApiError(404, 'Visit not found'); await needOutletScope(user!, v.outletId);
  if (v.status === 'closed') throw new ApiError(409, 'This visit is closed.');
  await db.update(S.visits).set({ checklist: body.items, status: 'in_progress' }).where(eq(S.visits.id, v.id));
  await audit(user!.id, 'visit.checklist', 'visit', v.id, body.items); return { ok: true };
} });
route('POST watchtower/visits/:id/outcome', {
  auth: O, schema: z.object({ outcome: z.enum(['ok', 'fix_needed', 'recalibration', 'escalate']), findings: z.record(z.string(), z.number().min(-500).max(500)), notes: z.string().max(500).optional() }),
  run: async ({ p, user, body }) => {
    const [v] = await db.select().from(S.visits).where(eq(S.visits.id, p.id)); if (!v) throw new ApiError(404, 'Visit not found'); await needOutletScope(user!, v.outletId);
    if (v.status === 'closed') throw new ApiError(409, 'This visit is closed.');
    const nz = await db.select().from(S.nozzles).where(eq(S.nozzles.outletId, v.outletId));
    for (const n of nz) if (body.findings[n.id] == null) throw new ApiError(400, `Enter the 5 L test result (ml off) for pump ${n.number}.`);
    const off = nz.filter((n) => Math.abs(body.findings[n.id]) > RESET_ML);
    if (body.outcome === 'ok' && off.length) throw new ApiError(400, `Pump ${off.map((n) => n.number).join(', ')} is more than ${RESET_ML} ml off, so the outcome cannot be OK.`);
    if (body.outcome !== 'ok' && !off.length && body.outcome === 'fix_needed' && !(body.notes ?? '').trim()) throw new ApiError(400, 'Add a note saying what needs fixing.');
    const date = todayIST();
    await db.delete(S.proofEvents).where(and(eq(S.proofEvents.outletId, v.outletId), eq(S.proofEvents.ref, v.id)));
    await db.insert(S.proofEvents).values(nz.map((n) => ({ id: uid('e_'), nozzleId: n.id, outletId: v.outletId, kind: Math.abs(body.findings[n.id]) > RESET_ML ? 'visit_fail' : 'visit_ok', date, mlOff: body.findings[n.id], ref: v.id })));
    await db.update(S.visits).set({ outcome: body.outcome, findings: body.findings, notes: body.notes ?? null, status: 'outcome_recorded' }).where(eq(S.visits.id, v.id));
    await audit(user!.id, 'visit.outcome', 'visit', v.id, body);
    await notificationProvider.send({ outletId: v.outletId, title: 'Visit outcome recorded', body: body.outcome === 'ok' ? 'An HP officer checked your nozzles within tolerance. Independently checked level recorded.' : 'An HP officer recorded a follow-up. Please check the proof dashboard for next steps.' });
    return { ok: true, resets: off.map((n) => n.number) };
  },
});
route('POST watchtower/visits/:id/close', { auth: O, run: async ({ p, user }) => {
  const [v] = await db.select().from(S.visits).where(eq(S.visits.id, p.id)); if (!v) throw new ApiError(404, 'Visit not found'); await needOutletScope(user!, v.outletId);
  if (!v.outcome) throw new ApiError(409, 'Record an outcome before closing.');
  await db.update(S.visits).set({ status: 'closed', closedAt: new Date() }).where(eq(S.visits.id, v.id));
  if (v.alertId) await db.update(S.alerts).set({ status: 'closed' }).where(eq(S.alerts.id, v.alertId));
  await db.update(S.checkRequests).set({ status: 'done' }).where(and(eq(S.checkRequests.outletId, v.outletId), eq(S.checkRequests.status, 'open')));
  await audit(user!.id, 'visit.closed', 'visit', v.id);
  return { ok: true };
} });
route('POST watchtower/random', { auth: O, run: async ({ user }) => randomVisits(user!.id, scopeCities(user!)) });
route('GET watchtower/outlet/:code', { auth: O, run: async ({ p, user }) => {
  const [o] = await db.select().from(S.outlets).where(eq(S.outlets.code, p.code.toUpperCase())); if (!o) throw new ApiError(404, 'Outlet not found'); needScope(user!, o.city);
  const [proof] = [...(await proofFor([o.id], true)).values()];
  const inputs = await inputsFor(o.id);
  const [als, vis, reps, au, cl] = await Promise.all([
    db.select().from(S.alerts).where(eq(S.alerts.outletId, o.id)), db.select().from(S.visits).where(eq(S.visits.outletId, o.id)),
    db.select().from(S.reports).where(and(eq(S.reports.outletId, o.id), gte(S.reports.createdAt, new Date(Date.now() - 30 * 864e5)))),
    db.select().from(S.audit).where(eq(S.audit.entityId, o.id)).limit(30), db.select().from(S.closes).where(and(eq(S.closes.outletId, o.id), gte(S.closes.date, addDays(todayIST(), -29)))),
  ]);
  const timeline = [
    ...als.map((a) => ({ at: a.createdAt, kind: 'alert', text: `Alert raised (rank ${a.score}): ${a.reasons.join('; ')}` })),
    ...vis.map((v) => ({ at: v.createdAt, kind: 'visit', text: `Visit ${v.status}${v.outcome ? `, outcome: ${v.outcome.replace('_', ' ')}` : ''}${v.random ? ' (random)' : ''}` })),
    ...reps.map((r) => ({ at: r.createdAt, kind: 'report', text: `Customer report: ${r.kind.replace('_', ' ')}` })),
    ...au.map((a) => ({ at: a.createdAt, kind: 'audit', text: a.action })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 40);
  return { internal: true, outlet: { code: o.code, name: o.name, city: o.city }, nozzles: proof.nozzles, inputs, closes: cl.map((c) => ({ date: c.date, sec: c.durationSec })), timeline };
} });
route('GET watchtower/feed', { auth: O, run: async ({ user }) => feedHealth(scopeCities(user!)) });
route('GET watchtower/kpi', { auth: O, run: async () => kpiBoard() });

// ================= TEST CENTRE =================
route('GET testcentre/nozzles', { auth: T, run: async ({ q }) => {
  const t = (q.get('q') ?? '').toLowerCase();
  const os = await db.select().from(S.outlets); const nz = await db.select().from(S.nozzles);
  return { outlets: os.filter((o) => !t || `${o.code} ${o.name}`.toLowerCase().includes(t)).slice(0, 12).map((o) => ({ code: o.code, name: o.name, nozzles: nz.filter((n) => n.outletId === o.id).sort((a, b) => a.number - b.number).map((n) => ({ id: n.id, number: n.number, fuel: n.fuel })) })) };
} });
route('POST testcentre/certificates', { auth: T, limit: ['cert', 30, 3600], run: async ({ body, user }) => {
  const b = z.object({ nozzleId: z.string(), refNo: z.string().min(3).max(40), issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(body);
  if (b.expiresOn <= b.issuedOn) throw new ApiError(400, 'Expiry must be after the issue date.');
  if (b.expiresOn < todayIST()) throw new ApiError(400, 'This certificate has already expired.');
  const [n] = await db.select().from(S.nozzles).where(eq(S.nozzles.id, b.nozzleId)); if (!n) throw new ApiError(404, 'Nozzle not found');
  let fileId: string | null = null;
  if (body.file instanceof File && body.file.size) {
    const buf = Buffer.from(await body.file.arrayBuffer());
    if (buf.length > 6 * 1024 * 1024) throw new ApiError(400, 'File larger than 6 MB.');
    const c = cleanImage(buf); const isPdf = buf.subarray(0, 4).toString() === '%PDF';
    if (!c && !isPdf) throw new ApiError(400, 'Upload a PDF, JPEG or PNG.');
    fileId = await storage.put(c ? c.buf : buf, c ? c.mime : 'application/pdf', 3650);
  } else throw new ApiError(400, 'Attach the certificate file.');
  const id = uid('cert_');
  await db.insert(S.certificates).values({ id, nozzleId: n.id, outletId: n.outletId, uploadedBy: user!.id, fileId, refNo: b.refNo, issuedOn: b.issuedOn, expiresOn: b.expiresOn });
  await audit(user!.id, 'cert.uploaded', 'certificate', id);
  return { ok: true, id, message: 'Uploaded. It shows as pending until an admin approves it. Nothing changes publicly yet.' };
} });
route('GET testcentre/certificates', { auth: T, run: async ({ user }) => {
  const rows = await db.select({ c: S.certificates, o: S.outlets, n: S.nozzles }).from(S.certificates).innerJoin(S.outlets, eq(S.outlets.id, S.certificates.outletId)).innerJoin(S.nozzles, eq(S.nozzles.id, S.certificates.nozzleId)).orderBy(desc(S.certificates.createdAt)).limit(40);
  return { certificates: rows.filter((r) => r.c.uploadedBy === user!.id || user!.role === 'admin').map(({ c, o, n }) => ({ id: c.id, refNo: c.refNo, status: c.status, issuedOn: c.issuedOn, expiresOn: c.expiresOn, outlet: o.name, code: o.code, pump: n.number })) };
} });

// ================= ADMIN =================
route('GET admin/summary', { auth: A, run: async () => {
  const c = async (t: string) => ((await db.execute(sql.raw(`select count(*)::int as n from ${t}`))).rows[0] as any).n;
  return { outlets: await c('outlets'), users: await c('users'), bills: await c('bills'), reports: await c('reports'), certificatesPending: ((await db.execute(sql`select count(*)::int as n from certificates where status='pending'`)).rows[0] as any).n, budget: await budgetStatus() };
} });
route('GET admin/outlets', { auth: A, run: async () => ({ outlets: (await db.select().from(S.outlets).orderBy(S.outlets.code)).map((o) => ({ code: o.code, name: o.name, city: o.city, hidden: !!o.hidden, outOfService: !!o.outOfService })) }) });
route('POST admin/outlets/:code/hidden', { auth: A, schema: z.object({ hidden: z.boolean() }), run: async ({ p, body, user }) => { await db.update(S.outlets).set({ hidden: body.hidden }).where(eq(S.outlets.code, p.code)); await audit(user!.id, 'outlet.hidden', 'outlet', p.code, body); return { ok: true }; } });
route('GET admin/users', { auth: A, run: async () => ({ users: (await db.select().from(S.users).orderBy(desc(S.users.createdAt)).limit(150)).map((u) => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phoneEnc ? maskPhone(decrypt(u.phoneEnc)) : null, deleted: !!u.deletedAt })) }) });
route('GET admin/settings', { auth: A, run: async () => ({ settings: Object.fromEntries((await db.select().from(S.settings)).map((s) => [s.key, s.value])), budget: await budgetStatus() }) });
route('PUT admin/settings/:key', { auth: A, schema: z.object({ value: z.any() }), run: async ({ p, body, user }) => {
  if (!['flags', 'content', 'rewards'].includes(p.key)) throw new ApiError(400, 'Unknown setting');
  if (p.key === 'rewards') { const n = Number(body.value?.monthlyBudgetPoints); if (!Number.isInteger(n) || n < 0 || n > 10_000_000) throw new ApiError(400, 'Budget must be a whole number of points.'); body.value = { monthlyBudgetPoints: n }; }
  await db.insert(S.settings).values({ key: p.key, value: body.value }).onConflictDoUpdate({ target: S.settings.key, set: { value: body.value } });
  await audit(user!.id, 'settings.update', 'settings', p.key, body.value); return { ok: true };
} });
route('GET admin/vouchers', { auth: A, run: async () => ({ vouchers: await db.select().from(S.vouchers).orderBy(S.vouchers.id) }) });
route('PUT admin/vouchers/:id', { auth: A, schema: z.object({ cost: z.number().int().min(1).max(100000), stock: z.number().int().min(0).max(100000), active: z.boolean() }), run: async ({ p, body, user }) => { await db.update(S.vouchers).set(body).where(eq(S.vouchers.id, p.id)); await audit(user!.id, 'voucher.update', 'voucher', p.id, body); return { ok: true }; } });
route('POST admin/vouchers', { auth: A, schema: z.object({ brand: z.string().min(2).max(40), title: z.string().min(3).max(80), cost: z.number().int().min(1), stock: z.number().int().min(0) }), run: async ({ body, user }) => { const id = uid('v_'); await db.insert(S.vouchers).values({ id, ...body }); await audit(user!.id, 'voucher.create', 'voucher', id); return { ok: true }; } });
route('POST watchtower/analyst', { auth: O, limit: ['analyst', 40, 3600], schema: z.object({ alertId: z.string().max(40).optional() }), run: async ({ user, body }) => { const r = await watchtowerAnalyst(body.alertId ?? null, user!.role, user!); if (!r) throw new ApiError(404, 'Alert not found'); return r; } });
/** DEMO_MODE only. Wipes and reseeds the sample data, the same job that runs nightly. Everyone is signed out afterwards. */
route('POST admin/demo/reset', { auth: A, limit: ['demoreset', 3, 3600], run: async () => {
  if (!env.demo) throw new ApiError(403, 'Resetting is only available in demo mode.');
  await resetDemoData();
  return { ok: true, message: 'Demo data was reset to the original sample data. Everyone is signed out.' };
} });
route('GET admin/agents', { auth: A, run: async () => recentRuns() });
route('GET admin/fraud/summary', { auth: A, run: async ({ user }) => fraudTriage(user!.role) });
route('GET admin/fraud', { auth: A, run: async () => {
  const rows = await db.select({ b: S.bills, o: S.outlets }).from(S.bills).leftJoin(S.outlets, eq(S.outlets.id, S.bills.outletId)).where(eq(S.bills.flagged, true)).orderBy(desc(S.bills.createdAt)).limit(50);
  return { items: rows.map(({ b, o }) => ({ id: b.id, user: b.userId.slice(0, 8) + '…', outlet: o?.name ?? null, status: b.status, reason: b.reason, createdAt: b.createdAt, amount: b.amount })) };
} });
route('POST admin/fraud/:id/clear', { auth: A, run: async ({ p, user }) => { await db.update(S.bills).set({ flagged: false }).where(eq(S.bills.id, p.id)); await audit(user!.id, 'fraud.cleared', 'bill', p.id); return { ok: true }; } });
route('GET admin/moderation', { auth: A, run: async () => ({ items: (await db.select().from(S.reports).where(eq(S.reports.moderation, 'review')).orderBy(desc(S.reports.createdAt)).limit(50)).map((r) => ({ id: r.id, kind: r.kind, text: r.text, createdAt: r.createdAt })) }) });
route('POST admin/moderation/:id', { auth: A, schema: z.object({ decision: z.enum(['approve', 'hide']) }), run: async ({ p, body, user }) => {
  const [r] = await db.select().from(S.reports).where(eq(S.reports.id, p.id)); if (!r) throw new ApiError(404, 'Not found');
  await db.update(S.reports).set({ moderation: body.decision === 'approve' ? 'ok' : 'hidden' }).where(eq(S.reports.id, r.id));
  if (body.decision === 'approve') await notificationProvider.send({ outletId: r.outletId, title: 'New report', body: 'A customer sent a report. Open your inbox to reply.' });
  await audit(user!.id, `moderation.${body.decision}`, 'report', r.id); return { ok: true };
} });
route('GET admin/certificates', { auth: A, run: async () => {
  const rows = await db.select({ c: S.certificates, o: S.outlets, n: S.nozzles }).from(S.certificates).innerJoin(S.outlets, eq(S.outlets.id, S.certificates.outletId)).innerJoin(S.nozzles, eq(S.nozzles.id, S.certificates.nozzleId)).orderBy(desc(S.certificates.createdAt)).limit(50);
  return { items: rows.map(({ c, o, n }) => ({ id: c.id, refNo: c.refNo, status: c.status, issuedOn: c.issuedOn, expiresOn: c.expiresOn, outlet: o.name, code: o.code, pump: n.number, fileId: c.fileId })) };
} });
route('POST admin/certificates/:id', { auth: A, schema: z.object({ decision: z.enum(['approve', 'reject']) }), run: async ({ p, body, user }) => {
  const [c] = await db.select().from(S.certificates).where(eq(S.certificates.id, p.id)); if (!c) throw new ApiError(404, 'Not found');
  if (c.status !== 'pending') throw new ApiError(409, 'Already decided.');
  await db.update(S.certificates).set({ status: body.decision === 'approve' ? 'approved' : 'rejected', decidedBy: user!.id, decidedAt: new Date() }).where(eq(S.certificates.id, c.id));
  if (body.decision === 'approve') await db.insert(S.proofEvents).values({ id: uid('e_'), nozzleId: c.nozzleId, outletId: c.outletId, kind: 'cert_approved', date: todayIST(), expires: c.expiresOn, ref: c.id });
  await notificationProvider.send({ outletId: c.outletId, title: body.decision === 'approve' ? 'Certificate approved' : 'Certificate not approved', body: body.decision === 'approve' ? `Certificate ${c.refNo} was approved. The nozzle now shows the top ladder level until ${c.expiresOn}.` : `Certificate ${c.refNo} was not approved.` });
  await audit(user!.id, `cert.${body.decision}`, 'certificate', c.id); return { ok: true };
} });
void rankOutlet;
