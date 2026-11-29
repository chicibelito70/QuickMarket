import { describe, it, expect } from 'vitest';
import { DEFAULT_TAX_RATE, getTaxRate } from './tax';
import { EnvValidationError, parseEnv } from './env';

const base = { SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' };

describe('getTaxRate', () => {
  it('usa 18 % si no hay variable', () => {
    expect(getTaxRate(undefined)).toBe(DEFAULT_TAX_RATE);
    expect(getTaxRate('')).toBe(0.18);
  });

  it('lee fracciones válidas, incluida 0', () => {
    expect(getTaxRate('0.16')).toBe(0.16);
    expect(getTaxRate('0')).toBe(0);
  });
});

describe('TAX_RATE en la validación del entorno', () => {
  it('por defecto es 0.18', () => {
    expect(parseEnv(base).TAX_RATE).toBe(0.18);
  });

  it('rechaza porcentajes escritos como entero', () => {
    expect(() => parseEnv({ ...base, TAX_RATE: '18' })).toThrow(EnvValidationError);
  });
});
