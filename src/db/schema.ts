import { pgTable, text, integer, timestamp, boolean, jsonb, doublePrecision, real, customType, index, uniqueIndex, primaryKey } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const id = () => text('id').primaryKey();
const ts = (n: string) => timestamp(n, { withTimezone: true });

export const users = pgTable('users', {
  id: id(), role: text('role').notNull().default('customer'), name: text('name'),
  phoneHash: text('phone_hash'), phoneEnc: text('phone_enc'), email: text('email'), passwordHash: text('password_hash'),
  city: text('city'), consentVersion: text('consent_version'), consentAt: ts('consent_at'), adult: boolean('adult').default(false),
  lang: text('lang').default('en'), scope: text('scope'), outletId: text('outlet_id'), dealerRole: text('dealer_role'), isDemo: boolean('is_demo').default(false),
  deletedAt: ts('deleted_at'), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [uniqueIndex('users_phone_hash').on(t.phoneHash), uniqueIndex('users_email').on(t.email)]);

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(), userId: text('user_id').notNull(), csrf: text('csrf').notNull(),
  expiresAt: ts('expires_at').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});
export const otps = pgTable('otps', {
  id: id(), phoneHash: text('phone_hash').notNull(), codeHash: text('code_hash').notNull(), attempts: integer('attempts').default(0).notNull(),
  expiresAt: ts('expires_at').notNull(), consumed: boolean('consumed').default(false), createdAt: ts('created_at').defaultNow().notNull(),
});
export const rateLimits = pgTable('rate_limits', { key: text('key').primaryKey(), count: integer('count').notNull(), resetAt: ts('reset_at').notNull() });

export const outlets = pgTable('outlets', {
  id: id(), code: text('code').notNull().unique(), name: text('name').notNull(), address: text('address').notNull(), city: text('city').notNull(), pin: text('pin').notNull(),
  lat: doublePrecision('lat').notNull(), lng: doublePrecision('lng').notNull(), corridor: text('corridor'), open24: boolean('open24').default(false),
  opensAt: text('opens_at').default('06:00'), closesAt: text('closes_at').default('22:00'), fuels: jsonb('fuels').$type<string[]>().notNull(),
  profile: jsonb('profile').$type<Record<string, any>>().default({}).notNull(), outOfService: boolean('out_of_service').default(false),
  oosAt: ts('oos_at'), dealerName: text('dealer_name'), feedLastSeen: ts('feed_last_seen'), hidden: boolean('hidden').default(false),
});
export const nozzles = pgTable('nozzles', {
  id: id(), outletId: text('outlet_id').notNull(), number: integer('number').notNull(), fuel: text('fuel').notNull(), tank: text('tank').notNull(),
}, (t) => [index('nozzles_outlet').on(t.outletId)]);
export const proofEvents = pgTable('proof_events', {
  id: id(), nozzleId: text('nozzle_id').notNull(), outletId: text('outlet_id').notNull(), kind: text('kind').notNull(), date: text('date').notNull(),
  mlOff: real('ml_off'), expires: text('expires'), ref: text('ref'),
}, (t) => [index('pe_nozzle').on(t.nozzleId)]);
export const readings = pgTable('readings', {
  id: id(), nozzleId: text('nozzle_id').notNull(), outletId: text('outlet_id').notNull(), date: text('date').notNull(), short: real('short').notNull(), source: text('source').default('crew'),
}, (t) => [index('rd_nozzle').on(t.nozzleId, t.date)]);
export const closes = pgTable('closes', {
  id: id(), outletId: text('outlet_id').notNull(), date: text('date').notNull(), durationSec: integer('duration_sec').notNull(), userId: text('user_id'),
  data: jsonb('data').$type<Record<string, any>>().notNull(), createdAt: ts('created_at').defaultNow().notNull(), editableUntil: ts('editable_until').notNull(), lockedAt: ts('locked_at'),
}, (t) => [uniqueIndex('closes_outlet_date').on(t.outletId, t.date)]);
export const feedDays = pgTable('feed_days', {
  outletId: text('outlet_id').notNull(), date: text('date').notNull(), salesL: real('sales_l').notNull(), tankDrawL: real('tank_draw_l').notNull(), chargerFault: boolean('charger_fault').default(false),
}, (t) => [primaryKey({ columns: [t.outletId, t.date] })]);
export const prices = pgTable('prices', {
  outletId: text('outlet_id').notNull(), fuel: text('fuel').notNull(), price: doublePrecision('price').notNull(), asOf: ts('as_of').notNull(), source: text('source').default('sample'),
}, (t) => [primaryKey({ columns: [t.outletId, t.fuel] })]);
export const amenities = pgTable('amenities', {
  outletId: text('outlet_id').notNull(), key: text('key').notNull(), declared: text('declared').notNull(), status: text('status').notNull(), source: text('source').notNull(),
  confirmedAt: ts('confirmed_at'), expiresAt: ts('expires_at'), disputed: boolean('disputed').default(false),
}, (t) => [primaryKey({ columns: [t.outletId, t.key] })]);
export const amenityVotes = pgTable('amenity_votes', {
  id: id(), outletId: text('outlet_id').notNull(), key: text('key').notNull(), userId: text('user_id').notNull(), yes: boolean('yes').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [index('av_o').on(t.outletId, t.key)]);
export const chargers = pgTable('chargers', {
  id: id(), outletId: text('outlet_id').notNull(), label: text('label').notNull(), kw: integer('kw').notNull(), tariff: doublePrecision('tariff').notNull(),
  declaredAvailable: boolean('declared_available').default(true), fault: boolean('fault').default(false), reportedDeadAt: ts('reported_dead_at'), updatedAt: ts('updated_at').defaultNow(),
});
export const peoplePlanet = pgTable('people_planet', {
  outletId: text('outlet_id').notNull(), key: text('key').notNull(), value: text('value').notNull(), tier: text('tier').notNull(),
}, (t) => [primaryKey({ columns: [t.outletId, t.key] })]);
export const offers = pgTable('offers', {
  id: id(), outletId: text('outlet_id').notNull(), title: text('title').notNull(), detail: text('detail').notNull(), validTo: text('valid_to'), active: boolean('active').default(true), createdAt: ts('created_at').defaultNow(),
});
export const bills = pgTable('bills', {
  id: id(), userId: text('user_id').notNull(), outletId: text('outlet_id'), status: text('status').notNull(), reason: text('reason'), imageHash: text('image_hash').notNull(), fileId: text('file_id'),
  fields: jsonb('fields').$type<Record<string, any>>().notNull(), confidence: jsonb('confidence').$type<Record<string, number>>().notNull(), checks: jsonb('checks').$type<any[]>().notNull(),
  billNo: text('bill_no'), dateTime: text('date_time'), amount: doublePrecision('amount'), reader: text('reader'), createdAt: ts('created_at').defaultNow().notNull(), flagged: boolean('flagged').default(false), phash: text('phash'),
}, (t) => [index('bills_user').on(t.userId), index('bills_hash').on(t.imageHash)]);
export const files = pgTable('files', { id: id(), mime: text('mime').notNull(), data: bytea('data').notNull(), createdAt: ts('created_at').defaultNow().notNull(), purgeAt: ts('purge_at').notNull() });
export const ledger = pgTable('ledger', {
  id: id(), txId: text('tx_id').notNull(), account: text('account').notNull(), amount: integer('amount').notNull(), reason: text('reason').notNull(), ref: text('ref'), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [index('ledger_acc').on(t.account)]);
export const stamps = pgTable('stamps', { id: id(), userId: text('user_id').notNull(), outletId: text('outlet_id').notNull(), date: text('date').notNull() }, (t) => [uniqueIndex('stamp_u').on(t.userId, t.outletId, t.date)]);
export const vouchers = pgTable('vouchers', { id: id(), brand: text('brand').notNull(), title: text('title').notNull(), cost: integer('cost').notNull(), stock: integer('stock').notNull(), active: boolean('active').default(true) });
export const redemptions = pgTable('redemptions', { id: id(), userId: text('user_id').notNull(), voucherId: text('voucher_id').notNull(), code: text('code').notNull(), cost: integer('cost').notNull(), createdAt: ts('created_at').defaultNow().notNull() });
export const reports = pgTable('reports', {
  id: id(), userId: text('user_id'), outletId: text('outlet_id').notNull(), kind: text('kind').notNull(), text: text('text'), nozzle: integer('nozzle'), fileId: text('file_id'), status: text('status').default('open').notNull(),
  moderation: text('moderation').default('ok').notNull(), reply: text('reply'), repliedAt: ts('replied_at'), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [index('rep_o').on(t.outletId)]);
export const alerts = pgTable('alerts', {
  id: id(), outletId: text('outlet_id').notNull(), score: integer('score').notNull(), band: text('band').notNull(), reasons: jsonb('reasons').$type<string[]>().notNull(), inputs: jsonb('inputs').$type<Record<string, any>>().notNull(),
  status: text('status').default('open').notNull(), random: boolean('random').default(false), reviewedBy: text('reviewed_by'), reviewedAt: ts('reviewed_at'), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [index('alerts_o').on(t.outletId)]);
export const visits = pgTable('visits', {
  id: id(), alertId: text('alert_id'), outletId: text('outlet_id').notNull(), officerId: text('officer_id'), status: text('status').default('assigned').notNull(), random: boolean('random').default(false),
  scheduledFor: text('scheduled_for'), checklist: jsonb('checklist').$type<Record<string, any>>().default({}).notNull(), outcome: text('outcome'), findings: jsonb('findings').$type<Record<string, number>>().default({}).notNull(),
  notes: text('notes'), createdAt: ts('created_at').defaultNow().notNull(), closedAt: ts('closed_at'),
});
export const certificates = pgTable('certificates', {
  id: id(), nozzleId: text('nozzle_id').notNull(), outletId: text('outlet_id').notNull(), uploadedBy: text('uploaded_by').notNull(), fileId: text('file_id'), refNo: text('ref_no').notNull(),
  issuedOn: text('issued_on').notNull(), expiresOn: text('expires_on').notNull(), status: text('status').default('pending').notNull(), decidedBy: text('decided_by'), decidedAt: ts('decided_at'), createdAt: ts('created_at').defaultNow().notNull(),
});
export const checkRequests = pgTable('check_requests', { id: id(), outletId: text('outlet_id').notNull(), requestedBy: text('requested_by').notNull(), status: text('status').default('open').notNull(), createdAt: ts('created_at').defaultNow().notNull() });
export const notifications = pgTable('notifications', { id: id(), userId: text('user_id'), outletId: text('outlet_id'), title: text('title').notNull(), body: text('body').notNull(), read: boolean('read').default(false), createdAt: ts('created_at').defaultNow().notNull() });
export const audit = pgTable('audit', { id: id(), actor: text('actor'), action: text('action').notNull(), entity: text('entity'), entityId: text('entity_id'), data: jsonb('data').$type<Record<string, any>>().default({}), createdAt: ts('created_at').defaultNow().notNull() });
export const settings = pgTable('settings', { key: text('key').primaryKey(), value: jsonb('value').$type<any>().notNull() });
export const invites = pgTable('invites', { code: text('code').primaryKey(), outletId: text('outlet_id').notNull(), dealerRole: text('dealer_role').notNull(), usedBy: text('used_by') });
export const statusToggles = pgTable('status_toggles', { outletId: text('outlet_id').notNull(), key: text('key').notNull(), value: text('value').notNull(), expiresAt: ts('expires_at'), updatedAt: ts('updated_at').defaultNow() }, (t) => [primaryKey({ columns: [t.outletId, t.key] })]);

export const agentRuns = pgTable('agent_runs', {
  id: id(), agent: text('agent').notNull(), actorRole: text('actor_role'), mode: text('mode').notNull(), input: text('input').notNull(), output: text('output').notNull(), tools: jsonb('tools').$type<string[]>().default([]).notNull(), ms: integer('ms').notNull().default(0), createdAt: ts('created_at').defaultNow().notNull(),
}, (t) => [index('agent_runs_agent').on(t.agent, t.createdAt)]);
