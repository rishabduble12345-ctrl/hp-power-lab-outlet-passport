'use client';
/** Sample bills are drawn in the browser with today's date so the demo always works, and carry a marker chunk for the scripted reader. */
import { todayIST, addDays } from './dates';

export interface SampleDef { n: number; title: string; blurb: string; fields: Record<string, any>; lowConf?: string; outcome: string }
export const SAMPLES = (): SampleDef[] => {
  const y = addDays(todayIST(), -1);
  const base = (o: any) => ({ dateTime: `${y}T09:42:00+05:30`, ...o });
  return [
    { n: 1, title: 'Sample bill 1: Petrol, Kolkata', blurb: 'Everything adds up. Should be saved and earn points.', outcome: 'Accepted', fields: base({ outletCode: 'KOL-01', product: 'Petrol', litres: 10, rate: 0, amount: 0, pump: 2, billNo: 'SMP-10021' }) },
    { n: 2, title: 'Sample bill 2: Diesel, Delhi NCR', blurb: 'Clean bill with one hard-to-read field, so you see the one-screen correction.', lowConf: 'litres', outcome: 'Accepted after a quick correction', fields: base({ outletCode: 'DEL-02', product: 'Diesel', litres: 20, rate: 0, amount: 0, pump: 1, billNo: 'SMP-20417' }) },
    { n: 3, title: 'Sample bill 3: Fails a check', blurb: 'Litres × rate does not equal the amount. Rejected with a plain reason.', outcome: 'Rejected: amount does not match', fields: base({ outletCode: 'BLR-03', product: 'Petrol', litres: 12, rate: 0, amount: 1900, pump: 1, billNo: 'SMP-30988' }) },
    { n: 4, title: 'Sample bill 4: Duplicate of bill 1', blurb: 'Same bill number as sample 1 on a different photo. Upload bill 1 first, then this one.', outcome: 'Rejected: duplicate', fields: base({ outletCode: 'KOL-01', product: 'Petrol', litres: 10, rate: 0, amount: 0, pump: 2, billNo: 'SMP-10021' }) },
  ];
};

const crcTable = (() => { const t: number[] = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function addTextChunk(png: Uint8Array, key: string, text: string): Uint8Array {
  const enc = new TextEncoder(); const body = new Uint8Array([...enc.encode(key), 0, ...enc.encode(text)]);
  const type = enc.encode('tEXt'); const chunk = new Uint8Array(12 + body.length); const dv = new DataView(chunk.buffer);
  dv.setUint32(0, body.length); chunk.set(type, 4); chunk.set(body, 8); dv.setUint32(8 + body.length, crc(chunk.subarray(4, 8 + body.length)));
  const out = new Uint8Array(png.length + chunk.length); out.set(png.subarray(0, 33)); out.set(chunk, 33); out.set(png.subarray(33), 33 + chunk.length); return out;
}

export async function sampleBlob(def: SampleDef, prices: Record<string, number>): Promise<Blob> {
  const f = { ...def.fields };
  // Fresh bill numbers each time so many visitors can try the demo; sample 4 repeats the number of the last sample 1 you made.
  const fresh = `SMP-${Math.floor(10000 + Math.random() * 89999)}`;
  f.billNo = def.n === 4 ? localStorage.getItem('pl_sample1_no') ?? fresh : fresh;
  if (def.n === 1) localStorage.setItem('pl_sample1_no', f.billNo);
  const rate = prices[`${f.outletCode}:${f.product.toLowerCase()}`] ?? 100;
  f.rate = rate;
  if (def.n === 3) f.amount = 1900; else f.amount = Math.round(f.litres * rate * 100) / 100;
  const c = document.createElement('canvas'); c.width = 600; c.height = 820; const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf7'; g.fillRect(0, 0, 600, 820); g.fillStyle = '#111'; g.textBaseline = 'top';
  const T = (t: string, x: number, y: number, size = 24, weight = 400, align: CanvasTextAlign = 'left') => { g.font = `${weight} ${size}px monospace`; g.textAlign = align; g.fillText(t, x, y); };
  T('HP POWER LAB · SAMPLE OUTLET', 300, 30, 26, 700, 'center'); T(`Outlet ${f.outletCode}`, 300, 70, 22, 400, 'center'); T('*** SAMPLE BILL: NOT A REAL RECEIPT ***', 300, 104, 18, 700, 'center');
  g.fillRect(30, 140, 540, 2);
  const d = new Date(f.dateTime); const ds = `${d.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' })} ${d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}`;
  const rows: [string, string][] = [['Bill No', f.billNo], ['Date/Time', ds], ['Pump', String(f.pump)], ['Product', f.product], ['Quantity (L)', f.litres.toFixed(2)], ['Rate (Rs/L)', f.rate.toFixed(2)], ['Amount (Rs)', f.amount.toFixed(2)]];
  rows.forEach(([k, v], i) => { T(k, 40, 170 + i * 56, 24); T(v, 560, 170 + i * 56, 26, 700, 'right'); });
  g.fillRect(30, 580, 540, 2); T('Thank you. Drive safe.', 300, 610, 20, 400, 'center'); T('Concept environment · no real payment', 300, 650, 16, 400, 'center');
  g.strokeStyle = '#999'; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(30 + i * 14, 760); g.lineTo(38 + i * 14, 770); g.stroke(); }
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const marker = JSON.stringify({ ...f, lowConf: def.lowConf ?? null });
  return new Blob([addTextChunk(bytes, 'plsample', marker) as BlobPart], { type: 'image/png' });
}
