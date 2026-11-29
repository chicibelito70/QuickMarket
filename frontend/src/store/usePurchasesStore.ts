import { create } from 'zustand';
import { getErrorMessage } from '../lib/errors';
import { createPurchase, uploadReceipt } from '../services/purchases';
import type { Product } from '../types';

/** Lo que necesita la lista de compra de un producto del catálogo. */
export type PurchaseProduct = Pick<Product, 'id' | 'name' | 'sku' | 'category' | 'stock'> & { price?: number };

export interface PurchaseCartItem extends PurchaseProduct {
  quantity: number;
  unit_cost: number;
  new_selling_price: number;
}

export type CompletePurchaseResult = { success: true } | { success: false; error: string };

interface PurchasesState {
  cart: PurchaseCartItem[];
  isProcessing: boolean;
  addToCart: (product: PurchaseProduct) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  updateUnitCost: (productId: string, unit_cost: number) => void;
  updateSellingPrice: (productId: string, price: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  completePurchase: (supplierName: string, receiptFile: File | null) => Promise<CompletePurchaseResult>;
}

const updateItem = (cart: PurchaseCartItem[], id: string, patch: Partial<PurchaseCartItem>) =>
  cart.map(item => (item.id === id ? { ...item, ...patch } : item));

export const usePurchasesStore = create<PurchasesState>((set, get) => ({
  cart: [],
  isProcessing: false,

  addToCart: (product) => {
    const { cart } = get();
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      set({ cart: updateItem(cart, product.id, { quantity: existing.quantity + 1 }) });
      return;
    }
    set({ cart: [...cart, { ...product, quantity: 1, unit_cost: 0, new_selling_price: product.price ?? 0 }] });
  },

  removeFromCart: (productId) => set({ cart: get().cart.filter(item => item.id !== productId) }),

  updateQuantity: (productId, quantity) => {
    if (!Number.isFinite(quantity) || quantity < 1) return;
    set({ cart: updateItem(get().cart, productId, { quantity: Math.floor(quantity) }) });
  },

  updateUnitCost: (productId, unit_cost) => {
    if (!Number.isFinite(unit_cost) || unit_cost < 0) return;
    set({ cart: updateItem(get().cart, productId, { unit_cost }) });
  },

  updateSellingPrice: (productId, price) => {
    if (!Number.isFinite(price) || price < 0) return;
    set({ cart: updateItem(get().cart, productId, { new_selling_price: price }) });
  },

  clearCart: () => set({ cart: [] }),

  /** Total en centavos para evitar errores de coma flotante. */
  getTotal: () =>
    get().cart.reduce((cents, item) => cents + Math.round(item.quantity * item.unit_cost * 100), 0) / 100,

  completePurchase: async (supplierName, receiptFile) => {
    const { cart, getTotal } = get();
    if (cart.length === 0) return { success: false, error: 'Lista vacía' };
    if (!supplierName.trim()) return { success: false, error: 'Debes indicar el proveedor' };

    set({ isProcessing: true });
    try {
      const receipt_url = receiptFile ? await uploadReceipt(receiptFile) : undefined;
      await createPurchase({
        supplier_name: supplierName.trim(),
        total_cost: getTotal(),
        ...(receipt_url ? { receipt_url } : {}),
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity,
          unit_cost: item.unit_cost,
          new_selling_price: item.new_selling_price,
        })),
      });
      set({ cart: [] });
      return { success: true };
    } catch (error) {
      console.error('Error completing purchase:', error);
      return { success: false, error: getErrorMessage(error, 'Error al guardar la compra') };
    } finally {
      set({ isProcessing: false });
    }
  },
}));
