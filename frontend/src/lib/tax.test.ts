import { describe, it, expect, vi } from 'vitest';
import { parseTaxRate, formatTaxRate, DEFAULT_TAX_RATE } from './tax';

describe('parseTaxRate', () => {
  it('usa la tasa por defecto si no hay variable', () => {
    expect(parseTaxRate(undefined)).toBe(DEFAULT_TAX_RATE);
    expect(parseTaxRate('')).toBe(DEFAULT_TAX_RATE);
  });

  it('lee fracciones válidas, incluida 0', () => {
    expect(parseTaxRate('0.12')).toBe(0.12);
    expect(parseTaxRate('0')).toBe(0);
  });

  it('rechaza valores inválidos o fuera de rango', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(parseTaxRate('abc')).toBe(DEFAULT_TAX_RATE);
    expect(parseTaxRate('15')).toBe(DEFAULT_TAX_RATE);
    expect(parseTaxRate('-0.1')).toBe(DEFAULT_TAX_RATE);
  });
});

describe('formatTaxRate', () => {
  it('formatea como porcentaje', () => {
    expect(formatTaxRate(0.15)).toBe('15%');
    expect(formatTaxRate(0)).toBe('0%');
    expect(formatTaxRate(0.125)).toBe('12.5%');
  });
});
