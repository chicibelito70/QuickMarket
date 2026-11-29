import { create } from 'zustand';
import { addCashMovement, closeCashShift, getCashStatus, updateCashSettings } from '../services/cash';
import type { CashMovementType, CashStatus } from '../types';

interface CashStore {
  cashStatus: CashStatus | null;
  isLoading: boolean;
  /** Recarga el estado. No lanza: si falla, deja el estado anterior y lo registra en consola. */
  fetchCashStatus: () => Promise<void>;
  /** Las acciones lanzan el error de la API para que la pantalla lo muestre. */
  updateCash: (opening_balance: number, petty_cash: number) => Promise<void>;
  addMovement: (type: CashMovementType, amount: number, description: string) => Promise<void>;
  closeShift: (real_cash_total: number) => Promise<void>;
}

export const useCashStore = create<CashStore>((set, get) => ({
  cashStatus: null,
  isLoading: false,

  fetchCashStatus: async () => {
    set({ isLoading: true });
    try {
      set({ cashStatus: await getCashStatus() });
    } catch (error) {
      console.error('Error loading cash status:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  updateCash: async (opening_balance, petty_cash) => {
    await updateCashSettings({ opening_balance, petty_cash });
    await get().fetchCashStatus();
  },

  addMovement: async (type, amount, description) => {
    await addCashMovement({ type, amount, description: description.trim() || undefined });
    await get().fetchCashStatus();
  },

  closeShift: async (real_cash_total) => {
    await closeCashShift(real_cash_total);
    await get().fetchCashStatus();
  },
}));
