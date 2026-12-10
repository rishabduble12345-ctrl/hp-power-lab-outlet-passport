/** Auto-seed on first boot. All outlets, people and bills are synthetic. */
import { sql, eq } from 'drizzle-orm';
import { db } from '@/db';
import * as S from '@/db/schema';
import { uid, hmac, encrypt, hashPassword, sha256 } from './crypto';
import { env } from './env';
import { priceProvider, CITIES } from './providers';
import { todayIST, addDays, lastNDates } from '@/lib/dates';
import { ISSUANCE, userAccount, POINTS } from '@/lib/ledger';
import { rankAll } from './services/watch';

function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261210);
const pick = <T,>(a: readonly T[]) => a[Math.floor(R() * a.length)];
const gauss = () => (R() + R() + R() - 1.5) * 2;
const chunk = async <T,>(rows: T[], f: (c: T[]) => Promise<any>, n = 500) => { for (let i = 0; i < rows.length; i += n) await f(rows.slice(i, i + n)); };

const WORDS = ['Meridian', 'Sunrise', 'Lakeview', 'Orchid', 'Banyan', 'Riverside', 'Crossroads', 'Greenway', 'Northgate', 'Harbour', 'Jubilee', 'Maple', 'Saffron', 'Peacock', 'Monsoon', 'Evergreen', 'Highfield', 'Marigold', 'Silverline', 'Kingfisher'];
const KOL = ['Salt Lake Sector V', 'Park Street Link', 'Behala Chowrasta', 'Dum Dum Cantonment', 'New Town Action Area II', 'Garia Station Road', 'Howrah Maidan', 'Ballygunge Phari', 'Tollygunge Circular', 'Baranagar Road', 'Rajarhat Chowmatha', 'Jadavpur 8B', 'Kasba Connector', 'Sealdah South', 'Barrackpore Trunk Road', 'EM Bypass Science City'];
const DEL = ['Dwarka Sector 21', 'Rohini Sector 9', 'Saket District Centre', 'Gurugram Sohna Road', 'Noida Sector 62', 'Lajpat Link', 'Vasant Kunj Ring', 'Faridabad NH-19', 'Ghaziabad Indirapuram', 'Janakpuri West', 'Okhla Phase II', 'Greater Noida Alpha', 'Pitampura Outer Ring', 'Mayur Vihar Link', 'Manesar Industrial'];
const BLR = ['Koramangala 5th Block', 'Whitefield Main Road', 'Electronic City Phase 1', 'Hebbal Flyover', 'Jayanagar 4th Block', 'Yeshwanthpur Ring', 'HSR Layout Sector 2', 'Bellandur Outer Ring', 'Indiranagar 100ft', 'Marathahalli Bridge', 'Banashankari 3rd Stage', 'Yelahanka New Town', 'KR Puram Junction', 'Sarjapur Road', 'Peenya Industrial'];
const HWY: [string, string, number, number][] = [
  ['Barasat Bypass', 'Kolkata–Siliguri', 22.72, 88.48], ['Krishnanagar Bypass', 'Kolkata–Siliguri', 23.4, 88.5], ['Berhampore Turn', 'Kolkata–Siliguri', 24.1, 88.25], ['Malda Town Link', 'Kolkata–Siliguri', 25.0, 88.14],
  ['Raiganj Crossing', 'Kolkata–Siliguri', 25.62, 88.12], ['Islampur Stretch', 'Kolkata–Siliguri', 26.27, 88.2], ['Siliguri Sevoke Road', 'Kolkata–Siliguri', 26.72, 88.4],
  ['Behror Highway Plaza', 'Delhi–Jaipur', 27.89, 76.28], ['Shahjahanpur Stretch', 'Delhi–Jaipur', 27.9, 76.4], ['Kotputli Bypass', 'Delhi–Jaipur', 27.7, 76.2],
  ['Ramanagara Rest Stop', 'Bengaluru–Mysuru', 12.72, 77.28], ['Maddur Tiffin Stop', 'Bengaluru–Mysuru', 12.58, 77.04], ['Mandya Bypass', 'Bengaluru–Mysuru', 12.52, 76.9], ['Channapatna Link', 'Bengaluru–Mysuru', 12.65, 77.2],
];
export const OUTLET_ADDR = (n: string) => n;

const cityGen = (city: 'Kolkata' | 'Delhi NCR' | 'Bengaluru', areas: string[], pre: string, base: { lat: number; lng: number }, pin: string) =>
  areas.map((a, i) => ({ code: `${pre}-${String(i + 1).padStart(2, '0')}`, name: `${WORDS[(i * 3 + pre.length) % WORDS.length]} Fuel Point`, address: `Plot ${10 + i * 7}, ${a}`, city, pin: pin + String(10 + i), lat: base.lat + (R() - 0.5) * 0.26, lng: base.lng + (R() - 0.5) * 0.26, corridor: null as string | null }));

export const STORY = {
  drift: 'KOL-03', silent: 'DEL-04', hwy3: 'NH-04', deadCharger: 'BLR-05', lvl4: 'DEL-01', level3: 'BLR-04', streak: 'KOL-01', womenSolar: 'BLR-07', dealerDemo: 'KOL-02',
  noPriceFresh: 'DEL-12',
};

export async function seedIfEmpty() {
  const [{ n }] = (await db.execute(sql`select count(*)::int as n from outlets`)).rows as any[];
  if (n > 0) { await ensureStaff(); await ensureEnvAdmin(); return; }
  console.log('[seed] seeding…');
  const today = todayIST();
  const days = lastNDates(30);
  const now = new Date();

  // ---- outlets ----
  const base = [
    ...cityGen('Kolkata', KOL, 'KOL', CITIES.kolkata, '7000'),
    ...cityGen('Delhi NCR', DEL, 'DEL', CITIES.delhi, '1100'),
    ...cityGen('Bengaluru', BLR, 'BLR', CITIES.bengaluru, '5600'),
    ...HWY.map(([a, c, lat, lng], i) => ({ code: `NH-${String(i + 1).padStart(2, '0')}`, name: `${WORDS[(i * 5 + 2) % WORDS.length]} Highway Point`, address: `${a}, ${c} corridor`, city: 'Highway', pin: c.startsWith('Kolkata') ? '734001' : c.startsWith('Delhi') ? '303101' : '571401', lat, lng, corridor: c })),
  ];
  const outletRows: (typeof S.outlets.$inferInsert)[] = [];
  const nozzleRows: (typeof S.nozzles.$inferInsert)[] = [];
  const dealers = ['A. Sen', 'R. Kapoor', 'M. Iyer', 'S. Banerjee', 'P. Nair', 'K. Malhotra', 'D. Rao', 'T. Das'];
  for (const o of base) {
    const hasCng = o.city !== 'Highway' && R() < 0.4;
    const hasEv = R() < 0.4 || o.code === STORY.deadCharger || o.code === STORY.dealerDemo;
    const fuels = ['petrol', 'diesel', ...(hasCng ? ['cng'] : []), ...(hasEv ? ['ev'] : [])];
    const id = 'o_' + o.code.toLowerCase();
    const open24 = o.city === 'Highway' || R() < 0.3 || o.code === STORY.streak;
    outletRows.push({ id, ...o, fuels, open24, opensAt: open24 ? '00:00' : pick(['05:30', '06:00', '06:30']), closesAt: open24 ? '23:59' : pick(['21:00', '22:00', '23:00']), dealerName: pick(dealers), profile: { sample: true } });
    const pump = [['petrol', 'P1'], ['petrol', 'P1'], ['diesel', 'D1'], ['diesel', 'D1'], ...(hasCng ? [['cng', 'C1']] : [])];
    const cnt = o.code === STORY.drift || o.code === STORY.lvl4 ? 4 : 2 + Math.floor(R() * 3);
    for (let i = 0; i < Math.min(cnt, pump.length); i++) nozzleRows.push({ id: `${id}_n${i + 1}`, outletId: id, number: i + 1, fuel: pump[i][0], tank: pump[i][1] });
  }
  await chunk(outletRows, (c) => db.insert(S.outlets).values(c));
  await chunk(nozzleRows, (c) => db.insert(S.nozzles).values(c));
  const oMap = new Map(outletRows.map((o) => [o.code, o]));
  const nzBy = new Map<string, typeof nozzleRows>();
  for (const n of nozzleRows) (nzBy.get(n.outletId) ?? nzBy.set(n.outletId, []).get(n.outletId)!).push(n);

  // ---- prices ----
  const priceRows: (typeof S.prices.$inferInsert)[] = [];
  outletRows.forEach((o, i) => {
    for (const f of o.fuels as string[]) {
      const p = priceProvider.price(o.city, f, i + f.length);
      const stale = o.code === STORY.noPriceFresh;
      priceRows.push({ outletId: o.id, fuel: f, price: p.price, asOf: stale ? new Date(now.getTime() - 4 * 864e5) : p.asOf });
    }
  });
  await chunk(priceRows, (c) => db.insert(S.prices).values(c));

  // ---- chargers ----
  const chargerRows: (typeof S.chargers.$inferInsert)[] = [];
  for (const o of outletRows) if ((o.fuels as string[]).includes('ev')) {
    const k = o.code === STORY.deadCharger ? 3 : 2 + Math.floor(R() * 2);
    for (let i = 0; i < k; i++) chargerRows.push({ id: `${o.id}_c${i + 1}`, outletId: o.id, label: `Charger ${i + 1}`, kw: pick([30, 60, 120]), tariff: 17 + Math.round(R() * 6), declaredAvailable: true, fault: o.code === STORY.deadCharger && i === 1, reportedDeadAt: o.code === STORY.deadCharger && i === 1 ? new Date(now.getTime() - 3 * 3600_000) : null });
  }
  await chunk(chargerRows, (c) => db.insert(S.chargers).values(c));

  // ---- amenities ----
  const amRows: (typeof S.amenities.$inferInsert)[] = [];
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
  for (const o of outletRows) {
    const code = o.code;
    const full = code === STORY.streak || code === STORY.womenSolar || code === STORY.lvl4 || code === STORY.hwy3;
    const set = (key: string, yes: boolean, source: string, h: number | null, extra: Partial<typeof S.amenities.$inferInsert> = {}) =>
      amRows.push({ outletId: o.id, key, declared: yes ? 'yes' : 'no', status: yes ? 'working' : 'not_available', source, confirmedAt: h == null ? null : hoursAgo(h), ...extra });
    for (const key of ['toilet', 'air', 'food', 'atm']) {
      const has = full || R() < (key === 'toilet' ? 0.9 : key === 'air' ? 0.85 : key === 'food' ? 0.45 : 0.4);
      const src = full ? 'hp_checked' : R() < 0.35 ? 'customers' : 'declared';
      const h = code === STORY.noPriceFresh ? 200 : Math.round(0.2 + R() * 30);
      set(key, has, has ? src : 'declared', has ? h : 5);
    }
    set('wheelchair', full || R() < 0.4, full ? 'hp_checked' : 'declared', 40);
    set('women_run', code === STORY.womenSolar || R() < 0.1, 'declared', 100);
    set('solar', code === STORY.womenSolar || R() < 0.2, 'declared', 100);
  }
  // the dealer-demo outlet: toilet declared working, customers say no -> disputed
  const dd = amRows.find((a) => a.outletId === 'o_' + STORY.dealerDemo.toLowerCase() && a.key === 'toilet')!;
  Object.assign(dd, { declared: 'yes', status: 'working', source: 'declared', disputed: true, confirmedAt: hoursAgo(5) });
  await chunk(amRows, (c) => db.insert(S.amenities).values(c));

  // ---- people & planet ----
  const pp: (typeof S.peoplePlanet.$inferInsert)[] = [];
  for (const o of outletRows) {
    const ws = o.code === STORY.womenSolar;
    pp.push({ outletId: o.id, key: 'women_staff', value: ws ? '100% of 9 staff' : `${Math.round(R() * 30)}% of staff`, tier: ws ? 'evidence' : 'declared' });
    pp.push({ outletId: o.id, key: 'pwd', value: ws ? '2 employed' : R() < 0.2 ? '1 employed' : 'None declared', tier: ws ? 'evidence' : 'declared' });
    pp.push({ outletId: o.id, key: 'local_hiring', value: ws ? '100% within 10 km' : `${60 + Math.round(R() * 40)}% within 10 km`, tier: ws ? 'confirmed' : 'declared' });
    pp.push({ outletId: o.id, key: 'solar', value: ws ? '18 kW rooftop' : amRows.find((a) => a.outletId === o.id && a.key === 'solar')?.declared === 'yes' ? '6 kW rooftop' : 'No', tier: ws ? 'evidence' : 'declared' });
    pp.push({ outletId: o.id, key: 'rainwater', value: ws || R() < 0.25 ? 'In use' : 'No', tier: ws ? 'evidence' : 'declared' });
    pp.push({ outletId: o.id, key: 'ev', value: (o.fuels as string[]).includes('ev') ? 'On site' : 'No', tier: 'declared' });
    pp.push({ outletId: o.id, key: 'waste', value: ws || R() < 0.5 ? 'Dry / wet bins in use' : 'Not declared', tier: ws ? 'confirmed' : 'declared' });
  }
  await chunk(pp, (c) => db.insert(S.peoplePlanet).values(c));

  // ---- readings, closes, proof events, feed ----
  const rd: (typeof S.readings.$inferInsert)[] = [];
  const cl: (typeof S.closes.$inferInsert)[] = [];
  const pe: (typeof S.proofEvents.$inferInsert)[] = [];
  const fd: (typeof S.feedDays.$inferInsert)[] = [];
  const chronic = new Set(['KOL-07', 'DEL-09', 'BLR-11']);
  const mildAmber = new Set(['DEL-06', 'BLR-02']);
  for (const o of outletRows) {
    const code = o.code;
    const nz = nzBy.get(o.id) ?? [];
    const feedOn = !['KOL-09', 'KOL-12', 'DEL-14', 'BLR-14', 'NH-03', 'NH-09'].includes(code);
    const missProb = code === STORY.streak || code === STORY.lvl4 || code === STORY.womenSolar ? 0 : code === STORY.drift ? 0.15 : 0.07;
    const nzBias = nz.map(() => gauss() * 2);
    let lastClose: string | null = null;
    days.forEach((d, di) => {
      const fromEnd = days.length - 1 - di;
      let closed = R() >= missProb;
      if (code === STORY.dealerDemo) closed = fromEnd !== 0 && R() > 0.04;
      else if (fromEnd === 0 && !['streak', 'lvl4', 'womenSolar', 'drift', 'level3', 'hwy3'].some((k) => (STORY as any)[k] === code)) closed = R() < 0.6;
      if (code === STORY.drift && (fromEnd === 2 || fromEnd === 4)) closed = false; // "2 of last 5 closes missed"
      if (code === STORY.drift && (fromEnd === 0 || fromEnd === 1 || fromEnd === 3)) closed = true;
      if (closed) {
        lastClose = d;
        const data: Record<string, any> = { nozzles: [], water: {}, chargers: {} };
        nz.forEach((n, ni) => {
          let s = nzBias[ni] + gauss() * 3;
          if (code === STORY.drift && n.number === 2) { const drift = [0, 0, 0, 1, 3, 5, 8, 10, 12, 14]; s = di >= 20 ? (di < 29 ? [8, 11, 13, 16, 17, 19, 22, 26, 28][di - 20] : 29) : s; }
          if (chronic.has(code) && ni === 0) s = 8 + gauss() * 2;
          if (mildAmber.has(code) && ni === 1 && fromEnd <= 3) s = 17 + gauss();
          s = Math.round(s);
          rd.push({ id: uid('r_'), nozzleId: n.id, outletId: o.id, date: d, short: s });
          data.nozzles.push({ id: n.id, short: s });
        });
        for (const t of new Set(nz.map((n) => n.tank))) data.water[t] = true;
        cl.push({ id: uid('c_'), outletId: o.id, date: d, durationSec: Math.round(26 + R() * 30), data, userId: null, createdAt: new Date(Date.parse(d + 'T12:00:00Z')), editableUntil: new Date(Date.parse(d + 'T12:10:00Z')), lockedAt: new Date(Date.parse(d + 'T12:10:00Z')) });
      }
      // feed
      const silent = code === STORY.silent && fromEnd < 6;
      if (feedOn && !silent) {
        const sales = Math.round(1800 + R() * 3600);
        let draw = sales * (1 + (R() - 0.5) * 0.006);
        if (code === STORY.drift && (fromEnd === 1 || fromEnd === 3)) draw = sales * 0.955;
        if (mildAmber.has(code) && fromEnd === 2) draw = sales * 0.96;
        fd.push({ outletId: o.id, date: d, salesL: sales, tankDrawL: Math.round(draw), chargerFault: code === STORY.deadCharger && fromEnd < 3 });
      }
    });
    const feedDates = fd.filter((f) => f.outletId === o.id).map((f) => f.date).sort();
    const lastFeed = feedDates[feedDates.length - 1] ?? null;
    nz.forEach((n) => {
      if (lastClose) pe.push({ id: uid('e_'), nozzleId: n.id, outletId: o.id, kind: 'crew', date: lastClose });
      if (lastFeed && feedDates.length >= 27) pe.push({ id: uid('e_'), nozzleId: n.id, outletId: o.id, kind: 'feed', date: lastFeed! });
      if (code === STORY.level3 || code === STORY.hwy3) pe.push({ id: uid('e_'), nozzleId: n.id, outletId: o.id, kind: 'visit_ok', date: addDays(today, -12), mlOff: 3 });
      if (code === STORY.lvl4 && n.number === 1) pe.push({ id: uid('e_'), nozzleId: n.id, outletId: o.id, kind: 'cert_approved', date: addDays(today, -40), expires: addDays(today, 325), ref: 'cert_demo_1' });
    });
    await db.update(S.outlets).set({ feedLastSeen: feedOn ? (code === STORY.silent ? new Date(now.getTime() - 6 * 864e5) : now) : null }).where(sql`id = ${o.id}`);
  }
  await chunk(rd, (c) => db.insert(S.readings).values(c), 1000);
  await chunk(cl, (c) => db.insert(S.closes).values(c));
  await chunk(pe, (c) => db.insert(S.proofEvents).values(c));
  await chunk(fd, (c) => db.insert(S.feedDays).values(c), 1000);
  // certificate record for the lvl4 story
  const vn = nzBy.get('o_' + STORY.lvl4.toLowerCase())![0];
  await db.insert(S.certificates).values({ id: 'cert_demo_1', nozzleId: vn.id, outletId: vn.outletId, uploadedBy: 'u_demo_testcentre', refNo: 'TC-2026-00417', issuedOn: addDays(today, -41), expiresOn: addDays(today, 325), status: 'approved', decidedBy: 'u_demo_admin', decidedAt: new Date(now.getTime() - 40 * 864e5) });

  // ---- offers ----
  await db.insert(S.offers).values(outletRows.filter((_, i) => i % 5 === 0).map((o) => ({ id: uid('of_'), outletId: o.id, title: pick(['Free air check with any fill', 'Tea at half price, 6–9 am', 'Car-wash 15% off with a saved bill']), detail: 'Sample offer from the outlet. Show your Passport stamp at the counter.', validTo: addDays(today, 20) })));

  // ---- staff + demo users + customers ----
  await ensureStaff();
  const phones: string[] = [];
  const custs: (typeof S.users.$inferInsert)[] = [];
  const names = ['Aarav', 'Diya', 'Kabir', 'Ira', 'Rohan', 'Anaya', 'Vihaan', 'Meera', 'Arjun', 'Saanvi', 'Neel', 'Tara', 'Dev', 'Riya', 'Ishaan', 'Nisha'];
  for (let i = 1; i <= 100; i++) {
    const ph = '90000' + String(i).padStart(5, '0');
    phones.push(ph);
    custs.push({ id: i === 1 ? 'u_demo_customer' : `u_c${i}`, role: 'customer', name: i === 1 ? 'Demo Customer' : pick(names), phoneHash: hmac(ph), phoneEnc: encrypt(ph), city: pick(['Kolkata', 'Delhi NCR', 'Bengaluru']), consentVersion: 'v1.0-2026-12', consentAt: now, adult: true, isDemo: i === 1 });
  }
  await chunk(custs, (c) => db.insert(S.users).values(c));
  const bills: (typeof S.bills.$inferInsert)[] = [];
  const led: (typeof S.ledger.$inferInsert)[] = [];
  const stamps: (typeof S.stamps.$inferInsert)[] = [];
  const tx = (userId: string, amt: number, reason: string, ref?: string) => { const t = uid('t_'); led.push({ id: uid('l_'), txId: t, account: ISSUANCE, amount: -amt, reason, ref }, { id: uid('l_'), txId: t, account: userAccount(userId), amount: amt, reason, ref }); };
  for (const c of custs) {
    tx(c.id!, POINTS.signup, 'signup');
    const k = c.id === 'u_demo_customer' ? 6 : Math.floor(R() * 5);
    const used = new Set<string>();
    for (let b = 0; b < k; b++) {
      const o = pick(outletRows); const d = addDays(today, -Math.floor(R() * 25) - 1);
      if (used.has(o.id + d)) continue; used.add(o.id + d);
      const f = pick(o.fuels as string[]).replace('ev', 'petrol');
      const rate = priceRows.find((p) => p.outletId === o.id && p.fuel === f)?.price ?? 100;
      const litres = Math.round((8 + R() * 30) * 100) / 100;
      const nzs = nzBy.get(o.id)!; const pump = pick(nzs).number;
      const fields = { outletCode: o.code, dateTime: `${d}T${String(8 + Math.floor(R() * 12)).padStart(2, '0')}:${String(Math.floor(R() * 60)).padStart(2, '0')}:00+05:30`, product: f[0].toUpperCase() + f.slice(1), litres, rate, amount: Math.round(litres * rate * 100) / 100, pump, billNo: `S${100000 + Math.floor(R() * 899999)}` };
      const id = uid('b_');
      bills.push({ id, userId: c.id!, outletId: o.id, status: 'accepted', imageHash: sha256(id), fields, confidence: {}, checks: [], billNo: fields.billNo, dateTime: fields.dateTime, amount: fields.amount, reader: 'seed', createdAt: new Date(Date.parse(d + 'T10:00:00Z')) });
      tx(c.id!, POINTS.bill, 'bill', id);
      stamps.push({ id: uid('s_'), userId: c.id!, outletId: o.id, date: d });
    }
    if (R() < 0.5) tx(c.id!, POINTS.amenity, 'amenity');
  }
  await chunk(bills, (c) => db.insert(S.bills).values(c));
  await chunk(led, (c) => db.insert(S.ledger).values(c), 1000);
  await chunk(stamps, (c) => db.insert(S.stamps).values(c));

  // ---- vouchers (sample) ----
  const V = [['CafeNova', 'Free filter coffee', 60], ['CafeNova', 'Cold coffee + snack', 140], ['QuickWash', 'Car wash voucher', 220], ['QuickWash', 'Two-wheeler wash', 90], ['TyreHub', 'Free tyre pressure + nitrogen top-up', 70], ['TyreHub', 'Wheel balancing 10% off', 120], ['RoadSnacks', 'Samosa and chai combo', 50], ['RoadSnacks', 'Family meal 15% off', 260], ['BookBay', '₹50 off a book', 110], ['BookBay', 'Magazine of your choice', 80], ['SwiftCab', '₹30 off next ride', 100], ['SwiftCab', '₹75 off airport ride', 210], ['GreenLeaf', 'Plant sapling gift', 130], ['GreenLeaf', 'Reusable bag', 40], ['CinePlex', 'Popcorn upgrade', 150], ['CinePlex', '₹100 off a ticket', 300], ['AutoCare', 'Free engine-oil check', 90], ['AutoCare', 'Wiper blade 20% off', 160], ['SnackBar', 'Fruit juice', 55], ['SnackBar', 'Ice-cream cone', 65]] as const;
  await db.insert(S.vouchers).values(V.map(([brand, title, cost], i) => ({ id: `v_${i + 1}`, brand, title, cost, stock: 50 })));

  // ---- reports, votes, notifications ----
  const rep: (typeof S.reports.$inferInsert)[] = [];
  const drift = 'o_' + STORY.drift.toLowerCase(), dc = 'o_' + STORY.deadCharger.toLowerCase(), dem = 'o_' + STORY.dealerDemo.toLowerCase();
  rep.push({ id: uid('rp_'), userId: 'u_c5', outletId: drift, kind: 'short_delivery', nozzle: 2, text: 'Felt a little short on pump 2, may be nothing.', createdAt: new Date(now.getTime() - 2 * 864e5) });
  rep.push({ id: uid('rp_'), userId: 'u_c9', outletId: drift, kind: 'short_delivery', nozzle: 2, text: 'Two-wheeler tank filled slower than usual.', createdAt: new Date(now.getTime() - 864e5) });
  rep.push({ id: uid('rp_'), userId: 'u_c3', outletId: dc, kind: 'charger_dead', nozzle: null, text: 'Charger 2 showed an error and would not start.', createdAt: new Date(now.getTime() - 4 * 3600e3) });
  rep.push({ id: uid('rp_'), userId: 'u_c4', outletId: dc, kind: 'charger_dead', nozzle: null, text: 'Charger 2 dead, waited 10 minutes.', createdAt: new Date(now.getTime() - 3 * 3600e3) });
  rep.push({ id: uid('rp_'), userId: 'u_c6', outletId: dem, kind: 'toilet_closed', nozzle: null, text: 'Toilet door was locked.', createdAt: new Date(now.getTime() - 6 * 3600e3) });
  rep.push({ id: uid('rp_'), userId: 'u_c7', outletId: dem, kind: 'air_pump', nozzle: null, text: 'Air pump hose leaking.', createdAt: new Date(now.getTime() - 20 * 3600e3) });
  await db.insert(S.reports).values(rep);
  await db.insert(S.amenityVotes).values([{ id: uid('av_'), outletId: dem, key: 'toilet', userId: 'u_c6', yes: false }, { id: uid('av_'), outletId: dem, key: 'toilet', userId: 'u_c7', yes: false }]);
  await db.insert(S.notifications).values([{ id: uid('n_'), userId: 'u_demo_customer', title: 'Welcome to your Passport', body: 'You earned 50 sample points for signing up. Points have no cash value.' }, { id: uid('n_'), outletId: dem, title: 'Toilet status disputed', body: 'Two customers say the toilet is not usable while it is declared working. Please check and update.' }]);

  // ---- settings & flags ----
  await db.insert(S.settings).values([
    { key: 'flags', value: { assistant: true, billUpload: true, rewards: true, evTab: true, community: true, offers: true } },
    { key: 'rewards', value: { monthlyBudgetPoints: 12000 } },
    { key: 'content', value: { homeHeadline: 'Every litre, proven.', faqNote: 'Sample content, editable in Admin.' } },
  ]);
  // invites
  await db.insert(S.invites).values([{ code: 'DEMO-OWNER-KOL02', outletId: dem, dealerRole: 'owner' }, { code: 'DEMO-CREW-KOL02', outletId: dem, dealerRole: 'crew' }, { code: 'DEMO-OWNER-DEL07', outletId: 'o_del-07', dealerRole: 'owner' }]);
  await rankAll(true);
  await ensureEnvAdmin();
  console.log('[seed] done');
}

/** A real admin from ADMIN_EMAIL / ADMIN_PASSWORD (not flagged demo). Safe to run on every boot. */
export async function ensureEnvAdmin() {
  if (!env.adminEmail || env.adminPassword.length < 10) return;
  const [u] = await db.select().from(S.users).where(eq(S.users.email, env.adminEmail));
  if (u) { if (u.role === 'admin') await db.update(S.users).set({ passwordHash: hashPassword(env.adminPassword) }).where(eq(S.users.id, u.id)); return; }
  await db.insert(S.users).values({ id: uid('u_'), role: 'admin', name: 'Admin', email: env.adminEmail, passwordHash: hashPassword(env.adminPassword), isDemo: false, adult: true }).onConflictDoNothing();
}
/** DEMO_MODE only: wipe every table and seed again, so visitors always start from the same sample data. */
export async function resetDemoData() {
  if (!env.demo) return false;
  const tables = ((await db.execute(sql`select tablename from pg_tables where schemaname = 'public'`)).rows as any[]).map((r) => `"${r.tablename}"`);
  if (!tables.length) return false;
  await db.execute(sql.raw(`truncate table ${tables.join(', ')} restart identity cascade`));
  await seedIfEmpty();
  console.log('[demo] nightly reset done');
  return true;
}
async function ensureStaff() {
  const [{ n }] = (await db.execute(sql`select count(*)::int as n from users where role <> 'customer'`)).rows as any[];
  if (n > 0) { const pw0 = hashPassword(env.staffPassword); await db.insert(S.users).values({ id: 'u_demo_officer_kol', role: 'officer', name: 'Demo Area Officer (Kolkata)', email: 'officer.kol@powerlab.demo', passwordHash: pw0, scope: 'Kolkata', isDemo: true, adult: true }).onConflictDoNothing(); return; }
  const pw = hashPassword(env.staffPassword);
  await db.insert(S.users).values([
    { id: 'u_demo_dealer', role: 'dealer', name: 'Demo Dealer (owner)', email: 'dealer@powerlab.demo', passwordHash: pw, outletId: 'o_' + STORY.dealerDemo.toLowerCase(), dealerRole: 'owner', isDemo: true, adult: true },
    { id: 'u_demo_officer', role: 'officer', name: 'Demo Officer', email: 'officer@powerlab.demo', passwordHash: pw, isDemo: true, adult: true },
    { id: 'u_demo_officer_kol', role: 'officer', name: 'Demo Area Officer (Kolkata)', email: 'officer.kol@powerlab.demo', passwordHash: pw, scope: 'Kolkata', isDemo: true, adult: true },
    { id: 'u_demo_testcentre', role: 'testcentre', name: 'Demo Test Centre', email: 'testcentre@powerlab.demo', passwordHash: pw, isDemo: true, adult: true },
    { id: 'u_demo_admin', role: 'admin', name: 'Demo Admin', email: 'admin@powerlab.demo', passwordHash: pw, isDemo: true, adult: true },
  ]).onConflictDoNothing();
}
