import type { Product, SaleDetail } from '../types';

/** Valor de venta de todo el stock (precio × existencias), en centavos para no acumular error. */
export const inventoryValue = (products: Pick<Product, 'price' | 'stock'>[]): number =>
  products.reduce((cents, p) => cents + Math.round(p.price * p.stock * 100), 0) / 100;

export const salesSummary = (sales: Pick<SaleDetail, 'total_amount'>[]) => {
  const totalRevenue = sales.reduce((cents, s) => cents + Math.round(s.total_amount * 100), 0) / 100;
  const totalTransactions = sales.length;
  return { totalRevenue, totalTransactions, avgTicket: totalTransactions > 0 ? totalRevenue / totalTransactions : 0 };
};

export type ExcelRow = Record<string, string | number>;

export interface ExcelCell {
  value: string | number;
  type: StringConstructor | NumberConstructor;
  fontWeight?: 'bold';
}

/**
 * Convierte las filas en una hoja para `write-excel-file`.
 * Las columnas son la unión de las claves en el orden en que aparecen; la primera fila
 * es el encabezado en negrita. Las filas vacías ({}) quedan como separador.
 */
export const toSheetData = (rows: ExcelRow[]): (ExcelCell | null)[][] => {
  const columns: string[] = [];
  for (const row of rows) for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key);

  const header = columns.map(c => ({ value: c, type: String, fontWeight: 'bold' as const }));
  const body = rows.map(row => columns.map(c => {
    const value = row[c];
    if (value === undefined || value === '') return null;
    return typeof value === 'number' ? { value, type: Number } : { value, type: String };
  }));
  return [header, ...body];
};

/** Filas para Excel, con una fila vacía y una fila final de total. */
export const buildSalesExcelRows = (sales: SaleDetail[]): ExcelRow[] => [
  ...sales.map(s => ({
    ID: s.id,
    FECHA: new Date(s.created_at).toLocaleString(),
    CLIENTE: s.customer_name || 'MOSTRADOR',
    CAJERO: s.profiles?.full_name || 'Desconocido',
    NCF: s.ncf || 'N/A',
    METODO_PAGO: s.payment_method,
    TOTAL: s.total_amount,
  })),
  {},
  { METODO_PAGO: 'GRAN TOTAL REPORTE', TOTAL: salesSummary(sales).totalRevenue },
];

export const buildInventoryExcelRows = (products: Product[]): ExcelRow[] => [
  ...products.map(p => ({
    PRODUCTO: p.name,
    SKU: p.sku,
    STOCK: p.stock,
    PRECIO_VENTA: p.price,
    VALOR_TOTAL_ESPERADO: Math.round(p.price * p.stock * 100) / 100,
  })),
  {},
  { PRECIO_VENTA: 'VALOR PUBLICO STOCK', VALOR_TOTAL_ESPERADO: inventoryValue(products) },
];

/** Encabezado y filas para la tabla del PDF, con la fila de total al final. */
export const buildSalesPdfTable = (sales: SaleDetail[]) => ({
  head: [['ID', 'Fecha', 'Cliente', 'Cobro', 'Total']],
  body: [
    ...sales.map(s => [s.id.slice(0, 8), new Date(s.created_at).toLocaleString(), s.customer_name || 'MOSTRADOR', s.payment_method, `$${s.total_amount.toFixed(2)}`]),
    ['', '', '', 'GRAN TOTAL REV.', `$${salesSummary(sales).totalRevenue.toFixed(2)}`],
  ],
});

export const buildInventoryPdfTable = (products: Product[]) => ({
  head: [['Producto', 'SKU', 'Stock', 'Precio']],
  body: [
    ...products.map(p => [p.name, p.sku, String(p.stock), `$${p.price.toFixed(2)}`]),
    ['', '', 'VALOR TOTAL INV.', `$${inventoryValue(products).toFixed(2)}`],
  ],
});
