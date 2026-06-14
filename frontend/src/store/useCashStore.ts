import { create } from 'zustand';
import { supabase } from '../lib/supabase';

const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  return `${protocol}//${hostname}:3000`;
};

interface CashStatus {
  id: string | null;
  opening_balance: number;
  petty_cash: number;
  total_cash_sales: number;
  expected_cash_total: number;
  status: 'open' | 'closed';
  movements: any[];
  net_movements: number;
  closed_at?: string;
  real_cash_total?: number;
  difference?: number;
}

interface CashStore {
  cashStatus: CashStatus | null;
  isLoading: boolean;
  fetchCashStatus: () => Promise<void>;
  updateCash: (opening_balance: number, petty_cash: number) => Promise<void>;
  addMovement: (type: string, amount: number, description: string) => Promise<void>;
  closeShift: (real_cash_total: number) => Promise<void>;
}

export const useCashStore = create<CashStore>((set, get) => ({
  cashStatus: null,
  isLoading: false,

  fetchCashStatus: async () => {
    set({ isLoading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const timestamp = new Date().getTime();
      const res = await fetch(`${getApiUrl()}/api/cash/status?t=${timestamp}`, {
        headers: {
          'Authorization': `Bearer ${session?.access_token}`,
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      set({ cashStatus: data });
    } catch (error) {
      console.error(error);
    } finally {
      set({ isLoading: false });
    }
  },

  updateCash: async (opening_balance, petty_cash) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${getApiUrl()}/api/cash/update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token}`
      },
      body: JSON.stringify({ opening_balance, petty_cash })
    });
    if (res.ok) {
      // Actualización optimista inmediata
      const current = get().cashStatus;
      if (current) {
        set({ 
          cashStatus: { 
            ...current, 
            opening_balance, 
            expected_cash_total: opening_balance + (current.total_cash_sales || 0) + (current.net_movements || 0) 
          } 
        });
      }
      await get().fetchCashStatus();
    }
  },

  addMovement: async (type, amount, description) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${getApiUrl()}/api/cash/move`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token}`
      },
      body: JSON.stringify({ type, amount, description })
    });
    if (res.ok) {
      // Actualización optimista inmediata
      const current = get().cashStatus;
      if (current) {
        const netChange = type === 'income' ? amount : -amount;
        set({ 
          cashStatus: { 
            ...current, 
            net_movements: (current.net_movements || 0) + netChange,
            expected_cash_total: (current.expected_cash_total || 0) + netChange 
          } 
        });
      }
      await get().fetchCashStatus();
    }
  },

  closeShift: async (real_cash_total) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${getApiUrl()}/api/cash/close-shift`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token}`
      },
      body: JSON.stringify({ real_cash_total })
    });
    if (res.ok) {
      // Marcar como cerrado inmediatamente
      const current = get().cashStatus;
      if (current) {
        set({ cashStatus: { ...current, status: 'closed', real_cash_total, difference: real_cash_total - current.expected_cash_total } });
      }
      await get().fetchCashStatus();
    }
  }
}));
