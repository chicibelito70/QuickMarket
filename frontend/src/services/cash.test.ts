import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('../lib/api', () => ({
  api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));

const cash = await import('./cash');

describe('cash service', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('getCashStatus convierte los DECIMAL que llegan como texto', async () => {
    get.mockResolvedValue({
      data: {
        id: 'c1', opening_balance: '500.00', petty_cash: '100', total_cash_sales: 25.5, expected_cash_total: 515.5,
        status: 'open', net_movements: -10, real_cash_total: null, difference: null,
        movements: [{ id: 'm1', type: 'expense', amount: '10.00', description: 'Botellón', created_at: '2026-11-28T10:00:00Z' }],
      },
    });

    const status = await cash.getCashStatus();

    expect(get).toHaveBeenCalledWith('/api/cash/status', expect.anything());
    expect(status).toMatchObject({ opening_balance: 500, petty_cash: 100, real_cash_total: null, difference: null });
    expect(status.movements[0].amount).toBe(10);
  });

  it('envía cada acción al endpoint correcto', async () => {
    post.mockResolvedValue({ data: { difference: -2 } });

    await cash.updateCashSettings({ opening_balance: 500, petty_cash: 100 });
    await cash.addCashMovement({ type: 'income', amount: 20, description: 'Venta de cartón' });
    const result = await cash.closeCashShift(498);

    expect(post).toHaveBeenNthCalledWith(1, '/api/cash/update', { opening_balance: 500, petty_cash: 100 });
    expect(post).toHaveBeenNthCalledWith(2, '/api/cash/move', { type: 'income', amount: 20, description: 'Venta de cartón' });
    expect(post).toHaveBeenNthCalledWith(3, '/api/cash/close-shift', { real_cash_total: 498 });
    expect(result).toEqual({ difference: -2 });
  });

  it('sumMovements suma solo el tipo pedido', () => {
    const movements = [
      { id: '1', type: 'expense' as const, amount: 10, description: null, created_at: '' },
      { id: '2', type: 'expense' as const, amount: 5.5, description: null, created_at: '' },
      { id: '3', type: 'income' as const, amount: 100, description: null, created_at: '' },
    ];
    expect(cash.sumMovements(movements, 'expense')).toBe(15.5);
    expect(cash.sumMovements(movements, 'withdrawal')).toBe(0);
  });
});
