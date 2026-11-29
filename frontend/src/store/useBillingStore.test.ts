import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';

const post = vi.fn();
vi.mock('../lib/api', () => ({ api: { post: (...args: unknown[]) => post(...args) } }));
vi.mock('../lib/supabase', () => ({ supabase: {} }));

const { useBillingStore } = await import('./useBillingStore');

const leche = { id: 'p1', name: 'Leche', price: 1.5, stock: 3, sku: '750100' };
const pan = { id: 'p2', name: 'Pan', price: '2.10', stock: '1', sku: '750200' };

const store = () => useBillingStore.getState();

const axiosErrorWith = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
};

describe('useBillingStore', () => {
  beforeEach(() => {
    useBillingStore.setState({ cart: [], isProcessing: false, taxRate: 0.15 });
    post.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe('addToCart', () => {
    it('agrega con cantidad 1 y convierte precio y stock de texto a número', () => {
      store().addToCart(pan);
      expect(store().cart).toEqual([{ ...pan, price: 2.1, stock: 1, quantity: 1 }]);
    });

    it('incrementa la cantidad si el producto ya está en el carrito', () => {
      store().addToCart(leche);
      store().addToCart(leche);
      expect(store().cart[0].quantity).toBe(2);
    });

    it('no pasa del stock disponible', () => {
      for (let i = 0; i < 5; i++) store().addToCart(leche);
      expect(store().cart[0].quantity).toBe(3);
    });

    it('no agrega productos agotados', () => {
      store().addToCart({ ...leche, stock: 0 });
      expect(store().cart).toHaveLength(0);
    });
  });

  describe('updateQuantity', () => {
    beforeEach(() => store().addToCart(leche));

    it('cambia la cantidad dentro del stock', () => {
      store().updateQuantity('p1', 2);
      expect(store().cart[0].quantity).toBe(2);
    });

    it('limita la cantidad al stock disponible', () => {
      store().updateQuantity('p1', 10);
      expect(store().cart[0].quantity).toBe(3);
    });

    it('elimina el producto si la cantidad es 0 o menos', () => {
      store().updateQuantity('p1', 0);
      expect(store().cart).toHaveLength(0);
    });
  });

  describe('totales', () => {
    it('aplica la tasa de impuesto configurada', () => {
      store().addToCart(leche);
      store().updateQuantity('p1', 2); // 3.00
      store().addToCart(pan); // 2.10

      expect(store().getSubtotal()).toBe(5.1);
      expect(store().getTax()).toBe(0.77);
      expect(store().getTotal()).toBe(5.87);
    });

    it('con tasa 0 el total es igual al subtotal', () => {
      useBillingStore.setState({ taxRate: 0 });
      store().addToCart(leche);
      expect(store().getTax()).toBe(0);
      expect(store().getTotal()).toBe(1.5);
    });
  });

  it('aplica el ITBIS de cada producto del carrito', () => {
    store().addToCart({ id: 'arroz', name: 'Arroz', sku: 'A', price: 10, stock: 5, tax_rate: '0.0000' });
    store().addToCart({ id: 'aceite', name: 'Aceite', sku: 'B', price: 10, stock: 5, tax_rate: 0.16 });
    store().addToCart({ id: 'pan', name: 'Pan', sku: 'C', price: 10, stock: 5 });

    expect(store().cart.map(i => i.tax_rate)).toEqual([0, 0.16, undefined]);
    // 0 + 1.60 + 1.50 (pan usa la tasa del store: 15 % en estas pruebas)
    expect(store().getTotals()).toEqual({ subtotal: 30, tax: 3.1, total: 33.1 });
  });

  describe('completeSale', () => {
    it('envía el contrato que espera el backend y vacía el carrito', async () => {
      post.mockResolvedValue({ data: { saleId: 's1', ncf: 'T-00000001', subtotal: 5.1, tax: 0.92, total: 6.02 } });
      store().addToCart(leche);
      store().updateQuantity('p1', 2);
      store().addToCart(pan);

      const result = await store().completeSale('card');

      // Los totales del resultado son los del servidor, no los calculados en el navegador.
      expect(result).toEqual({ success: true, saleId: 's1', ncf: 'T-00000001', totals: { subtotal: 5.1, tax: 0.92, total: 6.02 } });
      expect(post).toHaveBeenCalledWith('/api/sales', {
        items: [
          { product_id: 'p1', quantity: 2 },
          { product_id: 'p2', quantity: 1 },
        ],
        payment_method: 'card',
        invoice_type: 'normal',
      });
      const body = post.mock.calls[0][1];
      expect(body).not.toHaveProperty('userId');
      expect(body).not.toHaveProperty('cart');
      // Los montos los calcula el servidor; el cliente no los envía.
      for (const field of ['subtotal', 'tax', 'total']) expect(body).not.toHaveProperty(field);
      expect(body.items[0]).not.toHaveProperty('price');
      expect(store().cart).toHaveLength(0);
      expect(store().isProcessing).toBe(false);
    });

    it('no llama a la API con el carrito vacío', async () => {
      const result = await store().completeSale('cash');
      expect(result).toEqual({ success: false, error: 'El carrito está vacío' });
      expect(post).not.toHaveBeenCalled();
    });

    it('devuelve el mensaje de la API y conserva el carrito si falla', async () => {
      post.mockRejectedValue(axiosErrorWith(400, { message: 'Stock insuficiente para: Leche. Disponible: 1' }));
      store().addToCart(leche);

      const result = await store().completeSale('cash');

      expect(result).toEqual({ success: false, error: 'Stock insuficiente para: Leche. Disponible: 1' });
      expect(store().cart).toHaveLength(1);
      expect(store().isProcessing).toBe(false);
    });
  });

  it('envía el tipo de comprobante y el cliente sin espacios, y devuelve el NCF del servidor', async () => {
    post.mockResolvedValue({ data: { saleId: 's2', ncf: 'B0100000123', subtotal: 1.5, tax: 0.27, total: 1.77 } });
    store().addToCart(leche);

    const result = await store().completeSale('cash', {
      invoiceType: 'fiscal',
      customer: { name: '  Ferretería Sol  ', rnc: ' 101-0000-1 ' },
    });

    const body = post.mock.calls[0][1];
    expect(body).toMatchObject({
      invoice_type: 'fiscal',
      customer_name: 'Ferretería Sol',
      customer_rnc: '101-0000-1',
    });
    // El NCF ya no lo genera el navegador.
    expect(body).not.toHaveProperty('ncf');
    expect(result).toMatchObject({ success: true, saleId: 's2', ncf: 'B0100000123' });
  });

  it('no envía cliente vacío en un ticket normal', async () => {
    post.mockResolvedValue({ data: { saleId: 's3' } });
    store().addToCart(leche);

    await store().completeSale('cash', { customer: { name: '   ', rnc: '' } });

    const body = post.mock.calls[0][1];
    expect(body.invoice_type).toBe('normal');
    expect(body).not.toHaveProperty('customer_name');
    expect(body).not.toHaveProperty('customer_rnc');
  });

  it('usa un mensaje genérico si el error no trae mensaje', async () => {
    post.mockRejectedValue(null);
    store().addToCart(leche);

    const result = await store().completeSale('cash');

    expect(result).toEqual({ success: false, error: 'Error inesperado al procesar la venta' });
  });
});
