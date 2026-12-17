import { create } from 'zustand';
import { getErrorMessage } from '../lib/errors';
import { TAX_RATE } from '../lib/tax';
import { createSale } from '../services/sales';
import { calculateTotals, SaleTotals } from '../utils/saleTotals';
import type { CreateSalePayload, InvoiceType, PaymentMethod, Product, SaleCustomer } from '../types';

export type { PaymentMethod } from '../types';

/** Producto dentro del carrito. */
export interface CartItem {
  id: string;
  name: string;
  price: number;
  stock: number;
  sku: string;
  barcode?: string;
  quantity: number;
  /** ITBIS del producto. Si falta, se usa la tasa por defecto del store. */
  tax_rate?: number;
}

/** Lo mínimo que necesita el carrito de un producto. `price` y `stock` aceptan texto por seguridad. */
export type CartProductInput = Pick<Product, 'id' | 'name' | 'sku'> & {
  price: number | string;
  stock: number | string;
  barcode?: string;
  tax_rate?: number | string | null;
};

/** En éxito, `totals` son los montos que registró el servidor (los del ticket). */
export type CompleteSaleResult =
  | { success: true; saleId: string; ncf: string; totals: SaleTotals }
  | { success: false; error: string };

/** Datos del comprobante (DGII). Si no se indican, la venta es un ticket normal. El NCF lo asigna el servidor. */
export interface SaleInvoiceOptions {
  invoiceType?: InvoiceType;
  customer?: SaleCustomer;
}

interface BillingState {
  cart: CartItem[];
  isProcessing: boolean;
  taxRate: number;
  setTaxRate: (taxRate: number) => void;
  addToCart: (product: CartProductInput) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getTotals: () => SaleTotals;
  getSubtotal: () => number;
  getTax: () => number;
  getTotal: () => number;
  completeSale: (paymentMethod: PaymentMethod, invoice?: SaleInvoiceOptions) => Promise<CompleteSaleResult>;
}

const toNumber = (value: number | string): number =>
  typeof value === 'string' ? parseFloat(value) : value;

export const useBillingStore = create<BillingState>((set, get) => ({
  cart: [],
  isProcessing: false,
  taxRate: TAX_RATE,
  setTaxRate: (taxRate) => set({ taxRate }),

  addToCart: (input) => {
    const price = toNumber(input.price);
    const stock = toNumber(input.stock);
    const { cart } = get();
    const existingItem = cart.find(item => item.id === input.id);

    if (existingItem) {
      if (existingItem.quantity + 1 > stock) {
        console.warn(`Cannot add more of ${input.name}. Max stock reached.`);
        return;
      }
      set({
        cart: cart.map(item =>
          item.id === input.id ? { ...item, stock, quantity: item.quantity + 1 } : item
        )
      });
      return;
    }

    if (stock <= 0) {
      console.warn(`Cannot add ${input.name}. Out of stock.`);
      return;
    }
    const item: CartItem = {
      id: input.id,
      name: input.name,
      sku: input.sku || '',
      price,
      stock,
      quantity: 1,
      ...(input.barcode ? { barcode: input.barcode } : {}),
      ...(input.tax_rate !== undefined && input.tax_rate !== null && input.tax_rate !== ''
        ? { tax_rate: toNumber(input.tax_rate) }
        : {}),
    };
    set({ cart: [...cart, item] });
  },

  removeFromCart: (productId) => set({
    cart: get().cart.filter(item => item.id !== productId)
  }),

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeFromCart(productId);
      return;
    }
    set({
      cart: get().cart.map(item => {
        if (item.id !== productId) return item;
        if (quantity > item.stock) {
          console.warn(`Cannot set ${item.name} to ${quantity}. Only ${item.stock} in stock.`);
          return { ...item, quantity: item.stock };
        }
        return { ...item, quantity };
      })
    });
  },

  clearCart: () => set({ cart: [] }),

  getTotals: () => {
    const { cart, taxRate } = get();
    return calculateTotals(
      cart.map(item => ({
        price: item.price,
        quantity: item.quantity,
        taxRate: taxRate === 0 ? 0 : item.tax_rate,
      })),
      taxRate,
    );
  },
  getSubtotal: () => get().getTotals().subtotal,
  getTax: () => get().getTotals().tax,
  getTotal: () => get().getTotals().total,

  completeSale: async (paymentMethod, invoice = {}) => {
    const { cart, clearCart } = get();
    if (cart.length === 0) {
      return { success: false, error: 'El carrito está vacío' };
    }

    set({ isProcessing: true });
    const customerName = invoice.customer?.name?.trim();
    const customerRnc = invoice.customer?.rnc?.trim();
    const payload: CreateSalePayload = {
      items: cart.map(item => ({ product_id: item.id, quantity: item.quantity })),
      payment_method: paymentMethod,
      invoice_type: invoice.invoiceType ?? 'normal',
      ...(customerName ? { customer_name: customerName } : {}),
      ...(customerRnc ? { customer_rnc: customerRnc } : {}),
    };

    try {
      const { saleId, ncf, subtotal, tax, total } = await createSale(payload);
      clearCart();
      return { success: true, saleId, ncf, totals: { subtotal, tax, total } };
    } catch (error) {
      console.error('Error completing sale:', error);
      return { success: false, error: getErrorMessage(error, 'Error inesperado al procesar la venta') };
    } finally {
      set({ isProcessing: false });
    }
  }
}));
