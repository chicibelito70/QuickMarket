import { describe, it, expect, vi, beforeEach } from 'vitest';

const createPurchase = vi.fn();
const uploadReceipt = vi.fn();
vi.mock('../services/purchases', () => ({
  createPurchase: (...a: unknown[]) => createPurchase(...a),
  uploadReceipt: (...a: unknown[]) => uploadReceipt(...a),
}));

const { usePurchasesStore } = await import('./usePurchasesStore');
const store = () => usePurchasesStore.getState();

const arroz = { id: 'p1', name: 'Arroz', sku: '750300', category: 'Granos', stock: 120, price: 0.95 };

describe('usePurchasesStore', () => {
  beforeEach(() => {
    usePurchasesStore.setState({ cart: [], isProcessing: false });
    createPurchase.mockReset();
    uploadReceipt.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('agrega con cantidad 1, costo 0 y el precio actual como precio de venta', () => {
    store().addToCart(arroz);
    store().addToCart(arroz);
    expect(store().cart).toEqual([{ ...arroz, quantity: 2, unit_cost: 0, new_selling_price: 0.95 }]);
  });

  it('ignora cantidades, costos y precios inválidos', () => {
    store().addToCart(arroz);
    store().updateQuantity('p1', 0);
    store().updateQuantity('p1', NaN);
    store().updateUnitCost('p1', -1);
    store().updateSellingPrice('p1', -5);
    expect(store().cart[0]).toMatchObject({ quantity: 1, unit_cost: 0, new_selling_price: 0.95 });
  });

  it('calcula el total sin errores de coma flotante', () => {
    store().addToCart(arroz);
    store().updateQuantity('p1', 3);
    store().updateUnitCost('p1', 0.1);
    expect(store().getTotal()).toBe(0.3);
  });

  it('valida lista vacía y proveedor antes de llamar a la API', async () => {
    expect(await store().completePurchase('Sol', null)).toEqual({ success: false, error: 'Lista vacía' });
    store().addToCart(arroz);
    expect(await store().completePurchase('  ', null)).toEqual({ success: false, error: 'Debes indicar el proveedor' });
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it('sube el comprobante, registra la compra y vacía la lista', async () => {
    uploadReceipt.mockResolvedValue('https://storage/receipts/1.jpg');
    createPurchase.mockResolvedValue({ purchaseId: 'pu1' });
    store().addToCart(arroz);
    store().updateQuantity('p1', 10);
    store().updateUnitCost('p1', 0.8);
    const file = new File(['x'], 'factura.jpg', { type: 'image/jpeg' });

    const result = await store().completePurchase(' Distribuidora Sol ', file);

    expect(result).toEqual({ success: true });
    expect(uploadReceipt).toHaveBeenCalledWith(file);
    expect(createPurchase).toHaveBeenCalledWith({
      supplier_name: 'Distribuidora Sol',
      total_cost: 8,
      receipt_url: 'https://storage/receipts/1.jpg',
      items: [{ product_id: 'p1', quantity: 10, unit_cost: 0.8, new_selling_price: 0.95 }],
    });
    expect(store().cart).toHaveLength(0);
    expect(store().isProcessing).toBe(false);
  });

  it('conserva la lista y devuelve el mensaje si falla', async () => {
    createPurchase.mockRejectedValue(new Error('Producto no encontrado'));
    store().addToCart(arroz);

    const result = await store().completePurchase('Sol', null);

    expect(result).toEqual({ success: false, error: 'Producto no encontrado' });
    expect(uploadReceipt).not.toHaveBeenCalled();
    expect(store().cart).toHaveLength(1);
  });
});
