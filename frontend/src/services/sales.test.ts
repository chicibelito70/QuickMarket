import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQueryMock, type QueryResult } from '../test/supabaseMock';

const from = vi.fn();
const post = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => from(table) } }));
vi.mock('../lib/api', () => ({ api: { post: (...args: unknown[]) => post(...args) } }));

const sales = await import('./sales');

let query: ReturnType<typeof createQueryMock>;
const respondWith = (result: QueryResult) => {
  query = createQueryMock(result);
  from.mockReturnValue(query.builder);
};

describe('sales service', () => {
  beforeEach(() => {
    from.mockReset();
    post.mockReset();
  });

  it('createSale envía el payload al backend y devuelve la respuesta', async () => {
    const response = { message: 'ok', saleId: 's1', ncf: 'T-00000001', invoiceType: 'normal', subtotal: 3, tax: 0.54, total: 3.54 };
    post.mockResolvedValue({ data: response });
    const payload = {
      items: [{ product_id: 'p1', quantity: 2 }],
      payment_method: 'cash' as const,
    };

    expect(await sales.createSale(payload)).toEqual(response);
    expect(post).toHaveBeenCalledWith('/api/sales', payload);
  });

  it('listSales filtra por rango de fechas y convierte montos', async () => {
    respondWith({
      data: [{ id: 's1', total_amount: '3.45', subtotal: '3.00', tax_amount: '0.45', created_at: '2026-11-28T10:00:00Z' }],
      error: null,
    });

    const result = await sales.listSales({ from: '2026-11-21', to: '2026-11-28' });

    expect(query.argsOf('gte')).toEqual(['created_at', '2026-11-21T00:00:00']);
    expect(query.argsOf('lte')).toEqual(['created_at', '2026-11-28T23:59:59']);
    expect(query.argsOf('order')).toEqual(['created_at', { ascending: false }]);
    expect(result[0]).toMatchObject({ total_amount: 3.45, subtotal: 3, tax_amount: 0.45 });
  });

  it('listSales sin rango no filtra por fecha', async () => {
    respondWith({ data: [], error: null });
    await sales.listSales();
    expect(query.argsOf('gte')).toBeUndefined();
    expect(query.argsOf('lte')).toBeUndefined();
  });
});
