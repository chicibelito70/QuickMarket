import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface PurchaseProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
}

export interface PurchaseCartItem extends PurchaseProduct {
  quantity: number;
  unit_cost: number;
  new_selling_price: number;
}

interface PurchasesState {
  cart: PurchaseCartItem[];
  addToCart: (product: PurchaseProduct) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  updateUnitCost: (productId: string, unit_cost: number) => void;
  updateSellingPrice: (productId: string, price: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  
  isProcessing: boolean;
  completePurchase: (supplierName: string, receiptFile: File | null) => Promise<{ success: boolean; error?: string }>;
}

export const usePurchasesStore = create<PurchasesState>((set, get) => ({
  cart: [],
  
  addToCart: (product) => {
    set((state) => {
      const existing = state.cart.find(item => item.id === product.id);
      if (existing) {
        return {
          cart: state.cart.map(item =>
            item.id === product.id 
              ? { ...item, quantity: item.quantity + 1 }
              : item
          )
        };
      }
      // Initialize new_selling_price to existing product.price or 0 if undefined
      const currentPrice = (product as any).price || 0;
      return { cart: [...state.cart, { ...product, quantity: 1, unit_cost: 0, new_selling_price: currentPrice }] };
    });
  },

  removeFromCart: (productId) => {
    set((state) => ({
      cart: state.cart.filter(item => item.id !== productId)
    }));
  },

  updateQuantity: (productId, quantity) => {
    if (quantity < 1) return;
    set((state) => ({
      cart: state.cart.map(item =>
        item.id === productId ? { ...item, quantity } : item
      )
    }));
  },

  updateUnitCost: (productId, unit_cost) => {
    if (unit_cost < 0) return;
    set((state) => ({
      cart: state.cart.map(item =>
        item.id === productId ? { ...item, unit_cost } : item
      )
    }));
  },

  updateSellingPrice: (productId, price) => {
    if (price < 0) return;
    set((state) => ({
      cart: state.cart.map(item =>
        item.id === productId ? { ...item, new_selling_price: price } : item
      )
    }));
  },

  clearCart: () => set({ cart: [] }),

  getTotal: () => {
    return get().cart.reduce((total, item) => total + (item.quantity * item.unit_cost), 0);
  },

  isProcessing: false,

  completePurchase: async (supplierName, receiptFile) => {
    const { cart, getTotal } = get();
    if (cart.length === 0) return { success: false, error: 'Lista vacía' };
    if (!supplierName.trim()) return { success: false, error: 'Debes indicar el proveedor' };

    set({ isProcessing: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No autenticado');

      let receipt_url = '';

      // Upload image if provided
      if (receiptFile) {
        const fileExt = receiptFile.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('receipts')
          .upload(fileName, receiptFile);
          
        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('receipts')
          .getPublicUrl(fileName);
          
        receipt_url = publicUrl;
      }

      const payload = {
        supplier_name: supplierName,
        total_cost: getTotal(),
        receipt_url,
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity,
          unit_cost: item.unit_cost,
          new_selling_price: item.new_selling_price
        }))
      };

      const apiUrl = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000`;
      
      const res = await fetch(`${apiUrl}/api/purchases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Error al guardar la compra');
      }

      set({ cart: [], isProcessing: false });
      return { success: true };
    } catch (error: any) {
      set({ isProcessing: false });
      return { success: false, error: error.message };
    }
  }
}));
