import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Toaster } from './Toaster';
import { toast, useToastStore } from '../store/useToastStore';

describe('Toaster', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToastStore.setState({ toasts: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra los errores como alerta y el éxito como estado', () => {
    render(<Toaster />);
    act(() => {
      toast.error('No se pudo guardar');
      toast.success('Guardado');
    });

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(screen.getByRole('status')).toHaveTextContent('Guardado');
  });

  it('se cierra solo después del tiempo indicado', () => {
    render(<Toaster />);
    act(() => { toast.success('Guardado'); });
    expect(screen.getByText('Guardado')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(4000); });

    expect(screen.queryByText('Guardado')).not.toBeInTheDocument();
  });

  it('se puede cerrar con el botón', () => {
    render(<Toaster />);
    act(() => { toast.info('Hola'); });

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar notificación' }));

    expect(screen.queryByText('Hola')).not.toBeInTheDocument();
  });
});
