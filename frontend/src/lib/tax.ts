/** ITBIS de República Dominicana (18 %), la tasa que usa develop. */
export const DEFAULT_TAX_RATE = 0.18;

/**
 * Convierte VITE_TAX_RATE (fracción entre 0 y 1, por ejemplo "0.15") en número.
 * Si falta o no es válida, usa DEFAULT_TAX_RATE.
 */
export const parseTaxRate = (raw: string | undefined): number => {
  if (raw === undefined || raw.trim() === '') return DEFAULT_TAX_RATE;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    console.warn(`⚠️ VITE_TAX_RATE inválida ("${raw}"). Se usará ${DEFAULT_TAX_RATE}.`);
    return DEFAULT_TAX_RATE;
  }
  return value;
};

/** Formatea la tasa para mostrarla, por ejemplo 0.15 -> "15%" y 0.125 -> "12.5%". */
export const formatTaxRate = (rate: number): string =>
  `${Number((rate * 100).toFixed(2))}%`;

export const TAX_RATE = parseTaxRate(import.meta.env.VITE_TAX_RATE);
