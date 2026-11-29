import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastState {
  toasts: Toast[];
  show: (type: ToastType, message: string, durationMs?: number) => number;
  dismiss: (id: number) => void;
}

const DEFAULT_DURATION_MS = 4000;
let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (type, message, durationMs = DEFAULT_DURATION_MS) => {
    const id = nextId++;
    set({ toasts: [...get().toasts, { id, type, message }] });
    if (durationMs > 0) {
      setTimeout(() => get().dismiss(id), durationMs);
    }
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter(t => t.id !== id) }),
}));

/** Atajos para usar fuera de componentes: `toast.success('Guardado')`. */
export const toast = {
  success: (message: string) => useToastStore.getState().show('success', message),
  error: (message: string) => useToastStore.getState().show('error', message, 6000),
  info: (message: string) => useToastStore.getState().show('info', message),
};
