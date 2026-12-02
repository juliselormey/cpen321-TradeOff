import { createE2ERouter } from '../../src/routes/e2e';

describe('E2E fixture production guard', () => {
  const saved = { mode: process.env.NODE_ENV, enabled: process.env.E2E_ENABLED, url: process.env.DATABASE_URL };
  afterEach(() => {
    if (saved.mode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = saved.mode;
    if (saved.enabled === undefined) delete process.env.E2E_ENABLED; else process.env.E2E_ENABLED = saved.enabled;
    if (saved.url === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = saved.url;
  });
  it('rejects production even with an explicitly disposable database', () => {
    process.env.NODE_ENV = 'production';
    process.env.E2E_ENABLED = 'true';
    process.env.DATABASE_URL = 'mysql://localhost/tradeoff_e2e_tests';
    expect(() => createE2ERouter()).toThrow('cannot be enabled in production');
  });
  it('keeps disabled fixtures absent in production without requiring a database URL', () => {
    process.env.NODE_ENV = 'production';
    process.env.E2E_ENABLED = 'false';
    delete process.env.DATABASE_URL;
    expect(() => createE2ERouter()).not.toThrow();
  });
});
