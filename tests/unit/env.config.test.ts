import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/shared/config/env';

describe('Environment configuration guardrails', () => {
  const validProdBase = {
    NODE_ENV: 'production',
    CORS_ORIGINS: 'https://app.depopasteur.com',
    JWT_SECRET: 'a_super_strong_production_secret_with_at_least_32_characters',
  };

  it('applies secure production defaults automatically', () => {
    const cfg = parseEnv(validProdBase);
    expect(cfg.TRUST_PROXY).toBe(1);
    expect(cfg.ENABLE_DOCS).toBe(false);
    expect(cfg.STORAGE_PUBLIC_STATIC).toBe(false);
    expect(cfg.LOG_RETENTION_DAYS).toBe(365);
  });

  it('rejects wildcard CORS_ORIGINS in production', () => {
    expect(() =>
      parseEnv({
        ...validProdBase,
        CORS_ORIGINS: '*',
      }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it('rejects short JWT_SECRET in production', () => {
    expect(() =>
      parseEnv({
        ...validProdBase,
        JWT_SECRET: 'too_short_16_chr',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('requires S3 credentials when STORAGE_PROVIDER=s3', () => {
    expect(() =>
      parseEnv({
        ...validProdBase,
        STORAGE_PROVIDER: 's3',
      }),
    ).toThrow(/S3_BUCKET/);
  });
});
