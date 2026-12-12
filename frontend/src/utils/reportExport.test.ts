import { describe, it, expect } from 'vitest';
import {
  buildInventoryExcelRows, buildInventoryPdfTable, buildSalesExcelRows, buildSalesPdfTable, inventoryValue, salesSummary,
  toSheetData,
} from './reportExport';
import type { Product, SaleDetail } from '../types';

const sale = (id: string, total: number, extra: Partial<SaleDetail> = {}): SaleDetail => ({
  id, user_id: 'u1', customer_name: null, subtotal: total, tax_amount: 0, total_amount: total,
  payment_method: 'cash', created_at: '2026-11-28T15:00:00Z', profiles: null, sale_items: [], ...extra,
});

const product = (name: string, price: number, stock: number): Product =>
  ({ id: name, name, sku: name.toUpperCase(), category: null, category_id: null, price, stock, min_stock: 10, tax_rate: 0.18 });

describe('salesSummary', () => {
  it('suma sin errores de coma flotante y calcula el ticket medio', () => {
    expect(salesSummary([sale('a', 0.1), sale('b', 0.2)])).toEqual({ totalRevenue: 0.3, totalTransactions: 2, avgTicket: 0.15 });
    expect(salesSummary([])).toEqual({ totalRevenue: 0, totalTransactions: 0, avgTicket: 0 });
  });
});

it('inventoryValue multiplica precio por stock', () => {
  expect(inventoryValue([product('leche', 1.5, 3), product('pan', 2.1, 10)])).toBe(25.5);
});

describe('exportaciones de ventas', () => {
  const sales = [
    sale('s1', 10, { customer_name: 'Ana', ncf: 'B0200000001', profiles: { full_name: 'Cajero Uno' } }),
    sale('s2', 5.5),
  ];

  it('Excel incluye cajero, NCF y la fila de gran total', () => {
    const rows = buildSalesExcelRows(sales);
    expect(rows[0]).toMatchObject({ ID: 's1', CLIENTE: 'Ana', CAJERO: 'Cajero Uno', NCF: 'B0200000001', TOTAL: 10 });
    expect(rows[1]).toMatchObject({ CLIENTE: 'MOSTRADOR', CAJERO: 'Desconocido', NCF: 'N/A' });
    expect(rows[2]).toEqual({});
    expect(rows[3]).toEqual({ METODO_PAGO: 'GRAN TOTAL REPORTE', TOTAL: 15.5 });
  });

  it('PDF tiene 5 columnas y termina con el total', () => {
    const { head, body } = buildSalesPdfTable(sales);
    expect(head[0]).toHaveLength(5);
    expect(body.at(-1)).toEqual(['', '', '', 'GRAN TOTAL REV.', '$15.50']);
  });
});

describe('toSheetData', () => {
  it('arma encabezado en negrita, conserva números y deja vacías las celdas sin dato', () => {
    const data = toSheetData([{ ID: 's1', TOTAL: 10 }, {}, { METODO_PAGO: 'GRAN TOTAL', TOTAL: 10 }]);

    expect(data[0]).toEqual([
      { value: 'ID', type: String, fontWeight: 'bold' },
      { value: 'TOTAL', type: String, fontWeight: 'bold' },
      { value: 'METODO_PAGO', type: String, fontWeight: 'bold' },
    ]);
    expect(data[1]).toEqual([{ value: 's1', type: String }, { value: 10, type: Number }, null]);
    expect(data[2]).toEqual([null, null, null]);
    expect(data[3]).toEqual([null, { value: 10, type: Number }, { value: 'GRAN TOTAL', type: String }]);
  });

  it('el reporte de ventas completo se convierte sin perder filas', () => {
    const rows = buildSalesExcelRows([sale('s1', 5)]);
    expect(toSheetData(rows)).toHaveLength(rows.length + 1);
  });
});

describe('exportaciones de inventario', () => {
  const products = [product('leche', 1.5, 3)];

  it('Excel incluye el valor por producto y el total del stock', () => {
    const rows = buildInventoryExcelRows(products);
    expect(rows[0]).toEqual({ PRODUCTO: 'leche', SKU: 'LECHE', STOCK: 3, PRECIO_VENTA: 1.5, VALOR_TOTAL_ESPERADO: 4.5 });
    expect(rows.at(-1)).toEqual({ PRECIO_VENTA: 'VALOR PUBLICO STOCK', VALOR_TOTAL_ESPERADO: 4.5 });
  });

  it('PDF termina con el valor total del inventario', () => {
    expect(buildInventoryPdfTable(products).body.at(-1)).toEqual(['', '', 'VALOR TOTAL INV.', '$4.50']);
  });
});
