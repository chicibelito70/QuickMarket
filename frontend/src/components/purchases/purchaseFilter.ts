import type { Purchase } from '../../types';

export const formatPurchaseDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-DO', { year: 'numeric', month: 'short', day: 'numeric' });

/** Filtra el historial por proveedor, fecha mostrada, nombre o SKU de producto. */
export const filterPurchases = (purchases: Purchase[], query: string): Purchase[] => {
  const q = query.trim().toLowerCase();
  if (!q) return purchases;
  return purchases.filter(p =>
    (p.supplier_name ?? '').toLowerCase().includes(q) ||
    formatPurchaseDate(p.created_at).toLowerCase().includes(q) ||
    p.purchase_items.some(i =>
      (i.products?.name ?? '').toLowerCase().includes(q) || (i.products?.sku ?? '').toLowerCase().includes(q)),
  );
};
