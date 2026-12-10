export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build') {
    const { ready } = await import('./db');
    // fire and forget: migration + seed run in the background; API calls await it
    ready().then(() => console.log('[boot] database ready')).catch((e) => console.error('[boot] failed', e));
  }
}
