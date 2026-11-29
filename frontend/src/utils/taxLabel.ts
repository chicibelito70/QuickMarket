import { formatTaxRate } from '../lib/tax';

/**
 * Tasa común de las líneas, o null si hay tasas distintas.
 * Sin líneas devuelve `defaultRate`.
 */
export const commonTaxRate = (lineRates: (number | undefined)[], defaultRate: number): number | null => {
  const rates = new Set(lineRates.map(r => r ?? defaultRate));
  if (rates.size === 0) return defaultRate;
  return rates.size === 1 ? [...rates][0] : null;
};

/** "ITBIS (18%)" si todas las líneas tienen la misma tasa; "ITBIS" si se mezclan. */
export const taxLabel = (rate: number | null): string => (rate === null ? 'ITBIS' : `ITBIS (${formatTaxRate(rate)})`);
