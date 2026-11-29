import { describe, it, expect } from 'vitest';
import { computeDashboardMetrics, lastSevenDays, localDateKey, recentSales } from './dashboardMetrics';

/** Fecha local (no UTC) en ISO, para que las pruebas no dependan de la zona horaria. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
const now = new Date(2026, 10, 28, 15); // 28 nov 2026, 3 p. m. local

const sale = (created_at: string, total_amount: number, payment_method: 'cash' | 'card' | 'transfer' = 'cash') =>
  ({ created_at, total_amount, payment_method });

describe('computeDashboardMetrics', () => {
  const products = [{ stock: 5, min_stock: 10 }, { stock: 50, min_stock: 10 }, { stock: 0, min_stock: 0 }];

  it('suma totales, efectivo, transacciones, ticket medio y stock bajo', () => {
    const m = computeDashboardMetrics(
      [sale(at(2026, 11, 28), 100), sale(at(2026, 11, 28), 50, 'card'), sale(at(2026, 11, 20), 30)],
      products, now,
    );
    expect(m).toMatchObject({ totalSales: 180, cashSales: 130, totalOrders: 3, averageTicket: 60, lowStockItems: 2 });
  });

  it('calcula el crecimiento de hoy contra ayer', () => {
    const m = computeDashboardMetrics([sale(at(2026, 11, 28), 150), sale(at(2026, 11, 27), 100)], [], now);
    expect(m.growth).toBe(50);
  });

  it('crecimiento 100 si ayer no hubo ventas y hoy sí; 0 si no hubo ninguna', () => {
    expect(computeDashboardMetrics([sale(at(2026, 11, 28), 10)], [], now).growth).toBe(100);
    expect(computeDashboardMetrics([], [], now)).toMatchObject({ growth: 0, averageTicket: 0 });
  });

  it('agrupa por día local, no por la fecha UTC del texto', () => {
    // 11:30 p. m. local del 27: en UTC puede ser ya el 28, pero debe contar como ayer.
    const lateYesterday = new Date(2026, 10, 27, 23, 30).toISOString();
    const m = computeDashboardMetrics([sale(lateYesterday, 100), sale(at(2026, 11, 28), 100)], [], now);
    expect(m.growth).toBe(0);
  });
});

describe('lastSevenDays', () => {
  it('devuelve 7 puntos terminando hoy, con los días sin ventas en 0', () => {
    const points = lastSevenDays([sale(at(2026, 11, 28), 40), sale(at(2026, 11, 22), 5), sale(at(2026, 11, 1), 999)], now);
    expect(points).toHaveLength(7);
    expect(points.map(p => p.sales)).toEqual([5, 0, 0, 0, 0, 0, 40]);
  });
});

it('localDateKey formatea con ceros a la izquierda', () => {
  expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
});

it('recentSales ordena de la más reciente a la más antigua y limita', () => {
  const list = [{ id: 'a', created_at: at(2026, 11, 1) }, { id: 'b', created_at: at(2026, 11, 3) }, { id: 'c', created_at: at(2026, 11, 2) }];
  expect(recentSales(list, 2).map(s => s.id)).toEqual(['b', 'c']);
});
