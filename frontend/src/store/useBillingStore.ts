import { create } from 'zustand';
import { getErrorMessage } from '../lib/errors';
import { TAX_RATE } from '../lib/tax';
import { createSale } from '../services/sales';
import { calculateTotals, SaleTotals } from '../utils/saleTotals';
import type { CreateSalePayload, PaymentMethod, Product } from '../types';

export type { PaymentMethod } from '../types';
import axios from 'axios';
import { supabase } from '../lib/supabase';
import { useAuthStore } from './useAuthStore';


const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  return `${protocol}//${hostname}:3000`;
};

const API_URL = import.meta.env.VITE_API_URL || 
  `${window.location.protocol}//${window.location.hostname}:3000`;


/** Producto dentro del carrito. */
export interface CartItem {
  id: string;
  name: string;
  price: number;
  stock: number;
  sku: string;
  barcode?: string;
  quantity: number;
}

/** Lo mínimo que necesita el carrito de un producto. `price` y `stock` aceptan texto por seguridad. */
export type CartProductInput = Pick<Product, 'id' | 'name' | 'sku'> & {
  price: number | string;
  stock: number | string;
  barcode?: string;
};

export type CompleteSaleResult = { success: true } | { success: false; error: string };

interface BillingState {
  cart: CartItem[];
  isProcessing: boolean;
  taxRate: number;
  addToCart: (product: CartProductInput) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getTotals: () => SaleTotals;
  getSubtotal: () => number;
  getTax: () => number;
  getTotal: () => number;
  completeSale: (paymentMethod: PaymentMethod) => Promise<CompleteSaleResult>;
  completeSale: (paymentMethod: string, ncf?: string, invoiceType?: string, customerName?: string, customerRnc?: string) => Promise<{ success: boolean; error?: string }>;
}

const toNumber = (value: number | string): number =>
  typeof value === 'string' ? parseFloat(value) : value;

export const useBillingStore = create<BillingState>((set, get) => ({
  cart: [],
  isProcessing: false,
  taxRate: TAX_RATE,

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
      cart.map(item => ({ price: item.price, quantity: item.quantity })),
      taxRate,
    );
  },
  getSubtotal: () => get().getTotals().subtotal,
  getTax: () => get().getTotals().tax,
  getTotal: () => get().getTotals().total,

  completeSale: async (paymentMethod) => {
    const { cart, getTotals, clearCart } = get();
    if (cart.length === 0) {
      return { success: false, error: 'El carrito está vacío' };
    }

    set({ isProcessing: true });
    const totals = getTotals();
    const payload: CreateSalePayload = {
      items: cart.map(item => ({
        product_id: item.id,
        quantity: item.quantity,
        price: item.price,
      })),
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      payment_method: paymentMethod,
    };
  getSubtotal: () => get().cart.reduce((acc, item) => acc + (item.price * (item.quantity || 0)), 0),
  
  getTax: () => get().getSubtotal() * 0.18,
  getTotal: () => get().getSubtotal() + get().getTax(),

  completeSale: async (paymentMethod: string, ncf?: string, invoiceType?: string, customerName?: string, customerRnc?: string) => {
    const { cart, getTotal, getTax, getSubtotal, clearCart } = get();
    const { session } = useAuthStore.getState();
    
    set({ isProcessing: true });
    
    try {

      const apiUrl = `${getApiUrl()}/api/sales`;

      await axios.post(apiUrl, {
        items: cart.map(item => ({
          product_id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity
        })),
        subtotal: getSubtotal(),
        tax: getTax(),
        total: getTotal(),
        payment_method: paymentMethod,
        ncf,
        invoice_type: invoiceType,
        customer_name: customerName,
        customer_rnc: customerRnc
      }, {
        headers: {
          Authorization: `Bearer ${session?.access_token}`
        }
      });

    try {
      await createSale(payload);
      clearCart();
      return { success: true };
    } catch (error) {
      console.error('Error completing sale:', error);
      return { success: false, error: getErrorMessage(error, 'Error inesperado al procesar la venta') };
      return { 
        success: false, 
        error: error.response?.data?.message || error.response?.data?.error || 'Error de conexión con el servidor'
      };
    } finally {
      set({ isProcessing: false });
    }
  }

}));
