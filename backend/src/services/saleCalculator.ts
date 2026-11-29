export interface PricedLine {
  product_id: string;
  quantity: number;
  /** Precio unitario sin impuesto, tomado de la base de datos. */
  unit_price: number;
  /** ITBIS del producto (0..1). Si falta, se usa la tasa por defecto. */
  tax_rate?: number | null;
}

export interface CalculatedLine extends Omit<PricedLine, 'tax_rate'> {
  tax_rate: number;
  /** Importe de la línea sin impuesto. */
  total_price: number;
  tax_amount: number;
}

export interface SaleTotals {
  items: CalculatedLine[];
  subtotal: number;
  tax: number;
  total: number;
}

const toCents = (amount: number): number => Math.round(amount * 100);

/**
 * Junta las líneas repetidas del mismo producto sumando sus cantidades.
 * Así la validación de stock en SQL ve la cantidad real que se vende.
 */
export const mergeLines = <T extends { product_id: string; quantity: number }>(lines: T[]): T[] => {
  const byProduct = new Map<string, T>();
  for (const line of lines) {
    const existing = byProduct.get(line.product_id);
    byProduct.set(line.product_id, existing ? { ...existing, quantity: existing.quantity + line.quantity } : { ...line });
  }
  return [...byProduct.values()];
};

const assertRate = (rate: number) => {
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw new RangeError(`Tasa de impuesto inválida: ${rate}`);
  }
};

/**
 * Calcula el detalle y los totales de una venta.
 *
 * Mismo criterio que el frontend (`calculateTotals`): el precio no incluye impuesto,
 * cada línea usa el ITBIS de su producto (o `defaultTaxRate` si no tiene), el impuesto
 * se redondea por línea a centavos y luego se suma.
 * Todo se hace en centavos enteros para evitar errores de coma flotante.
 */
export const calculateSaleTotals = (lines: PricedLine[], defaultTaxRate: number): SaleTotals => {
  assertRate(defaultTaxRate);

  let subtotalCents = 0;
  let taxCents = 0;

  const items = lines.map(line => {
    const taxRate = line.tax_rate ?? defaultTaxRate;
    assertRate(taxRate);
    const lineCents = toCents(line.unit_price * line.quantity);
    const lineTaxCents = Math.round(lineCents * taxRate);
    subtotalCents += lineCents;
    taxCents += lineTaxCents;
    return { ...line, tax_rate: taxRate, total_price: lineCents / 100, tax_amount: lineTaxCents / 100 };
  });

  return {
    items,
    subtotal: subtotalCents / 100,
    tax: taxCents / 100,
    total: (subtotalCents + taxCents) / 100,
  };
};
