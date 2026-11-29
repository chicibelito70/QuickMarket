import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('../lib/api', () => ({
  api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('../lib/supabase', () => ({ supabase: {} }));

const purchases = await import('./purchases');

describe('purchases service', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('listPurchases convierte los montos a número', async () => {
    get.mockResolvedValue({
      data: [{ id: 'pu1', supplier_name: 'Sol', total_cost: '8.00', receipt_url: null, created_at: '',
        purchase_items: [{ id: 'i1', product_id: 'p1', quantity: '10', unit_cost: '0.80', total_cost: '8.00', products: null }] }],
    });

    const [p] = await purchases.listPurchases();

    expect(get).toHaveBeenCalledWith('/api/purchases');
    expect(p.total_cost).toBe(8);
    expect(p.purchase_items[0]).toMatchObject({ quantity: 10, unit_cost: 0.8, total_cost: 8 });
  });

  it('getPriceHistory codifica el id del producto', async () => {
    get.mockResolvedValue({ data: [] });
    await purchases.getPriceHistory('a/b');
    expect(get).toHaveBeenCalledWith('/api/purchases/product/a%2Fb/history');
  });

  it('buildReceiptFileName conserva la extensión y quita caracteres raros', () => {
    expect(purchases.buildReceiptFileName({ name: 'Factura.JPG' }, 1000, 0.5)).toBe('1000_i.jpg');
    expect(purchases.buildReceiptFileName({ name: 'foto.p"ng' }, 1000, 0.5)).toBe('1000_i.png');
    expect(purchases.buildReceiptFileName({ name: 'sin-extension' }, 1000, 0.5)).toBe('1000_i');
  });
});
