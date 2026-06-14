import { create } from 'zustand';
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


export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  sku: string;
  barcode?: string;
  quantity?: number;
}

interface BillingState {
  cart: Product[];
  isProcessing: boolean;
  addToCart: (product: any) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTax: () => number;
  getTotal: () => number;
  completeSale: (paymentMethod: string, ncf?: string, invoiceType?: string, customerName?: string, customerRnc?: string) => Promise<{ success: boolean; error?: string }>;
}

export const useBillingStore = create<BillingState>((set, get) => ({
  cart: [],
  isProcessing: false,

  addToCart: (product: Product) => {
    const { cart } = get();
    const existingItem = cart.find(item => item.id === product.id);

    if (existingItem) {
      // If product is already in cart, check if adding one more exceeds stock
      const currentQty = existingItem.quantity || 0;
      if (currentQty + 1 > product.stock) {
        console.warn(`Cannot add more of ${product.name}. Max stock reached.`);
        return;
      }
      set({
        cart: cart.map(item =>
          item.id === product.id ? { ...item, quantity: (item.quantity || 0) + 1 } : item
        )
      });
    } else {
      // If product is not in cart, check if initial stock allows adding 1
      if (product.stock <= 0) {
        console.warn(`Cannot add ${product.name}. Out of stock.`);
        return;
      }
      const productToAdd = {
        ...product,
        price: typeof product.price === 'string' ? parseFloat(product.price) : product.price,
        sku: product.sku || '',
        quantity: 1
      };
      set({ cart: [...cart, productToAdd as any] });
    }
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
      cart: get().cart.map(item => 
        item.id === productId ? { ...item, quantity } : item
      )
    });
  },

  clearCart: () => set({ cart: [] }),

  getSubtotal: () => get().cart.reduce((acc, item) => acc + (item.price * (item.quantity || 0)), 0),
  
  getTax: () => get().getSubtotal() * 0.18,
  getTotal: () => get().getSubtotal() + get().getTax(),

  completeSale: async (paymentMethod: string, ncf?: string, invoiceType?: string, customerName?: string, customerRnc?: string) => {
    const { cart, getTotal, getTax, getSubtotal, clearCart } = get();
    const { session } = useAuthStore.getState();
    
    set({ isProcessing: true });
    
    try {

      const apiUrl = `${getApiUrl()}/api/sales`;

      const apiUrl = `${API_URL}/api/sales`;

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

      clearCart();
      return { success: true };
    } catch (error: any) {
      console.error('Error completing sale:', error);
      return { 
        success: false, 
        error: error.response?.data?.message || error.response?.data?.error || 'Error de conexión con el servidor'
      };
    } finally {
      set({ isProcessing: false });
    }
  }

}));
