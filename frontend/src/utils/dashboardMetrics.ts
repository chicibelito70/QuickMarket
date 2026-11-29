import { isLowStock } from '../services/products';
import type { Product, Sale } from '../types';

export interface DashboardMetrics {
  totalSales: number;
  cashSales: number;
  totalOrders: number;
  lowStockItems: number;
  averageTicket: number;
  /** Variación de hoy contra ayer, en %, con un decimal. 100 si ayer no hubo ventas y hoy sí. */
  growth: number;
}

export interface ChartPoint {
  name: string;
  sales: number;
}

/** Fecha local en formato YYYY-MM-DD. */
export const localDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const daysAgo = (now: Date, offset: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - offset);
  return d;
};

/**
 * Total vendido por día local. `created_at` viene en UTC, así que se convierte a la
 * fecha local antes de agrupar (una venta de las 9 p. m. no debe caer en el día siguiente).
 */
export const salesByDay = (sales: Pick<Sale, 'created_at' | 'total_amount'>[]): Map<string, number> => {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const key = localDateKey(new Date(sale.created_at));
    totals.set(key, (totals.get(key) ?? 0) + sale.total_amount);
  }
  return totals;
};

export const computeDashboardMetrics = (
  sales: Pick<Sale, 'created_at' | 'total_amount' | 'payment_method'>[],
  products: Pick<Product, 'stock' | 'min_stock'>[],
  now: Date = new Date(),
): DashboardMetrics => {
  const totalSales = sales.reduce((acc, s) => acc + s.total_amount, 0);
  const cashSales = sales.filter(s => s.payment_method === 'cash').reduce((acc, s) => acc + s.total_amount, 0);
  const byDay = salesByDay(sales);
  const today = byDay.get(localDateKey(now)) ?? 0;
  const yesterday = byDay.get(localDateKey(daysAgo(now, 1))) ?? 0;

  let growth = 0;
  if (yesterday > 0) growth = ((today - yesterday) / yesterday) * 100;
  else if (today > 0) growth = 100;

  return {
    totalSales,
    cashSales,
    totalOrders: sales.length,
    lowStockItems: products.filter(isLowStock).length,
    averageTicket: sales.length > 0 ? totalSales / sales.length : 0,
    growth: parseFloat(growth.toFixed(1)),
  };
};

/** Ventas de los últimos 7 días (de hace 6 días a hoy) para la gráfica. */
export const lastSevenDays = (sales: Pick<Sale, 'created_at' | 'total_amount'>[], now: Date = new Date()): ChartPoint[] => {
  const byDay = salesByDay(sales);
  return Array.from({ length: 7 }, (_, i) => {
    const date = daysAgo(now, 6 - i);
    return {
      name: date.toLocaleDateString('es-DO', { weekday: 'short' }),
      sales: byDay.get(localDateKey(date)) ?? 0,
    };
  });
};

/** Las `limit` ventas más recientes. */
export const recentSales = <T extends Pick<Sale, 'created_at'>>(sales: T[], limit = 5): T[] =>
  [...sales].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit);
