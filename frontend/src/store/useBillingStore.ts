import { create } from 'zustand';

export interface Product {
  id: string;
  name: string;
  barcode: string;
  price: number;
  stock: number;
  image_url?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

interface BillingState {
  cart: CartItem[];
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getSubtotal: () => number;
  getTax: () => number;
  isProcessing: boolean;
  completeSale: (paymentMethod: string) => Promise<{ success: boolean; saleId?: string; error?: string }>;
}

export const useBillingStore = create<BillingState>((set, get) => ({
  cart: [],
  isProcessing: false,
  
  addToCart: (product) => set((state) => {
    const existingItem = state.cart.find((item) => item.id === product.id);
    if (existingItem) {
      return {
        cart: state.cart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        ),
      };
    }
    return { cart: [...state.cart, { ...product, quantity: 1 }] };
  }),

  removeFromCart: (productId) => set((state) => ({
    cart: state.cart.filter((item) => item.id !== productId),
  })),

  updateQuantity: (productId, quantity) => set((state) => ({
    cart: state.cart.map((item) =>
      item.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item
    ),
  })),

  clearCart: () => set({ cart: [] }),

  getSubtotal: () => {
    return get().cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  getTax: () => {
    return get().getSubtotal() * 0.15; // Assuming 15% tax
  },

  getTotal: () => {
    return get().getSubtotal() + get().getTax();
  },

  completeSale: async (paymentMethod: string) => {
    const { cart, getSubtotal, getTax, getTotal } = get();
    
    set({ isProcessing: true });
    
    try {
      const response = await fetch('http://localhost:3000/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cart,
          subtotal: getSubtotal(),
          tax: getTax(),
          total: getTotal(),
          paymentMethod,
          userId: '00000000-0000-0000-0000-000000000000' // Mock user ID for now
        })
      });

      const data = await response.json();
      
      if (!response.ok) throw new Error(data.message || 'Error al procesar la venta');

      set({ cart: [], isProcessing: false });
      return { success: true, saleId: data.saleId };
    } catch (error: any) {
      set({ isProcessing: false });
      return { success: false, error: error.message };
    }
  }
}));
