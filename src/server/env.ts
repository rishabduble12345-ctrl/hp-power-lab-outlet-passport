export const env = {
  get demo() { return (process.env.DEMO_MODE ?? 'true') !== 'false'; },
  get sessionSecret() { return process.env.SESSION_SECRET || 'dev-session-secret-change-me-0123456789'; },
  get encKey() { return process.env.ENCRYPTION_KEY || 'dev-encryption-key-change-me-0123456789'; },
  get anthropicKey() { return process.env.ANTHROPIC_API_KEY || ''; },
  get anthropicModel() { return process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'; },
  get staffPassword() { return process.env.SEED_STAFF_PASSWORD || 'powerlab-demo'; },
  get adminEmail() { return (process.env.ADMIN_EMAIL || '').trim().toLowerCase(); },
  get adminPassword() { return process.env.ADMIN_PASSWORD || ''; },
  get databaseUrl() { return process.env.DATABASE_URL || ''; },
  get smsProvider() { return process.env.SMS_PROVIDER || 'mock'; },
};
export const CONSENT_VERSION = 'v1.0-2026-12';
