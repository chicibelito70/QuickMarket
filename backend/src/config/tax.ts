/** ITBIS de República Dominicana. */
export const DEFAULT_TAX_RATE = 0.18;

/**
 * Tasa de impuesto que usa el servidor para calcular las ventas.
 * Se lee de TAX_RATE; `getEnv()` ya rechaza valores inválidos al arrancar,
 * así que aquí solo se cae al valor por defecto si la variable no existe.
 */
export const getTaxRate = (raw: string | undefined = process.env.TAX_RATE): number => {
  if (raw === undefined || raw.trim() === '') return DEFAULT_TAX_RATE;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : DEFAULT_TAX_RATE;
};
