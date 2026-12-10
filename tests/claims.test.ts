import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { claimLabel, claimSentence, mayUseVerifiedWording } from '@/lib/claims';

const ROOT = path.resolve(__dirname, '..');
const SCAN_DIRS = ['src', 'messages', 'tests', 'e2e', 'public', 'scripts', 'render.yaml'];
// The eval and access specs name the strong words only to assert that nothing but level 4 ever shows them.
const ALLOWED = new Set(['src/lib/claims.ts', 'tests/claims.test.ts', 'tests/evals/assistant.cases.ts', 'tests/evals/assistant.test.ts', 'e2e/extra.spec.ts']);
function walk(p: string, out: string[] = []) {
  if (!fs.existsSync(p)) return out;
  const st = fs.statSync(p);
  if (st.isDirectory()) for (const f of fs.readdirSync(p)) walk(path.join(p, f), out);
  else if (/\.(ts|tsx|json|md|yaml|yml|html|svg|webmanifest|js|mjs)$/.test(p)) out.push(p);
  return out;
}
const files = SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d)));

describe('claims ladder', () => {
  it('labels', () => {
    expect([0, 1, 2, 3, 4].map((l) => claimLabel(l as any))).toEqual(['No record', 'Crew-recorded', 'System-recorded', 'Independently checked', 'Verified']);
    expect(mayUseVerifiedWording(3)).toBe(false);
    expect(mayUseVerifiedWording(4)).toBe(true);
  });
  it('sentence carries level and date', () => {
    expect(claimSentence(3, 1, '2026-12-03')).toBe('Pump 3 checked 3 Dec, crew-recorded');
    expect(claimSentence(3, 2, '2026-12-03')).not.toMatch(/verified|certified|guaranteed/i);
  });
  it('no string outside claims.ts uses the strongest words', () => {
    const bad: string[] = [];
    for (const f of files) {
      const rel = path.relative(ROOT, f);
      if (ALLOWED.has(rel)) continue;
      const txt = fs.readFileSync(f, 'utf8');
      if (/\b(verified|certified|guaranteed|guarantee|guarantees|certify)\b/i.test(txt)) bad.push(rel);
    }
    expect(bad).toEqual([]);
  });
  it('banned words never appear', () => {
    const bad: string[] = [];
    for (const f of files) {
      const rel = path.relative(ROOT, f);
      if (ALLOWED.has(rel)) continue;
      if (/\b(students?|teams?|competitions?|case stud(y|ies))\b/i.test(fs.readFileSync(f, 'utf8'))) bad.push(rel);
    }
    expect(bad).toEqual([]);
  });
});
