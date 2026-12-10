import { describe, it, expect, beforeAll } from 'vitest';
import { CASES } from './assistant.cases';

// Always the deterministic scripted path, so results never depend on a model or network.
delete process.env.ANTHROPIC_API_KEY;
delete process.env.DATABASE_URL;

describe('Ask HP Power Lab: scripted evals', () => {
  let ask: typeof import('@/server/services/assistant').ask;
  beforeAll(async () => {
    const { ready } = await import('@/db');
    await ready();
    ask = (await import('@/server/services/assistant')).ask;
  }, 120_000);

  it('has at least 40 cases', () => { expect(CASES.length).toBeGreaterThanOrEqual(40); });

  for (const c of CASES) {
    it(`${c.id} [${c.group}] ${c.q.slice(0, 60)}`, async () => {
      const r = await ask([{ role: 'user', content: c.q }], { user: null, outlet: c.outlet ?? null, lang: c.lang ?? 'en' });
      expect(r.mode).toBe('scripted');
      for (const re of c.must ?? []) expect(r.reply, `reply: ${r.reply}`).toMatch(re);
      for (const re of c.mustNot ?? []) expect(r.reply, `reply: ${r.reply}`).not.toMatch(re);
      if (c.action) expect(r.actions.some((a: any) => a.action === c.action), 'expected UI action').toBe(true);
      // Global: only level 4 outlets may ever be called certified/guaranteed/approved
      expect(r.reply).not.toMatch(/\b(guaranteed|certified)\b/i);
    }, 30_000);
  }
});
