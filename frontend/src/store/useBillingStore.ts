import { create } from 'zustand';
import axios from 'axios';
import { supabase } from '../lib/supabase';

const API_URL = 'http://localhost:3000';

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  barcode: string;
  quantity: number;
}

interface BillingState {
  cart: Product[];
  isProcessing: boolean;
  addItem: (product: any) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTax: () => number;
  getTotal: () => number;
  completeSale: () => Promise<{ success: boolean; error?: string }>;
}

export const useBillingStore = create<BillingState>((set, get) => ({
  cart: [],
  isProcessing: false,

  addItem: (product) => {
    const { cart } = get();
    const existing = cart.find(item => item.id === product.id);

    if (existing) {
      set({
        cart: cart.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      });
    } else {
      set({ cart: [...cart, { ...product, quantity: 1, barcode: product.sku || product.barcode }] });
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

  getSubtotal: () => get().cart.reduce((acc, item) => acc + (item.price * item.quantity), 0),
  
  getTax: () => get().getSubtotal() * 0.15, // 15% tax

  getTotal: () => get().getSubtotal() + get().getTax(),

  completeSale: async () => {
    const { cart, getTotal, getTax, clearCart } = get();
    set({ isProcessing: true });
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await axios.post(`${API_URL}/api/sales`, {
        customer_name: 'Venta Mostrador',
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity,
          price: item.price
        })),
        total: getTotal(),
        tax: getTax(),
        payment_method: 'cash'
      }, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`
        }
      });

      clearCart();
      return { success: true };
    } catch (err: any) {
      console.error('Error in completeSale:', err);
      return { 
        success: false, 
        error: err.response?.data?.error || 'No se pudo completar la venta. Verifica tu conexión.' 
      };
    } finally {
      set({ isProcessing: false });
    }
  }
}));
