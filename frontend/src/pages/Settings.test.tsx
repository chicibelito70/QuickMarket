import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Settings from './Settings';
import * as settingsService from '../services/settings';

vi.mock('../services/settings', () => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
}));

const mockSettings: settingsService.StoreSettings = {
  id: 1,
  store_name: 'QuickMarket Test',
  store_rnc: '130-00000-1',
  store_address: 'Calle Principal #1',
  store_phone: '809-555-1234',
  receipt_footer: 'Gracias por preferirnos',
  tax_rate: 0.18,
  currency: 'DOP',
  default_min_stock: 10,
  role_permissions: {
    supervisor: ['billing', 'cash', 'inventory', 'purchases', 'reports'],
    cashier: ['billing', 'cash'],
  },
};

describe('Settings page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carga y muestra la configuración actual', async () => {
    vi.mocked(settingsService.getSettings).mockResolvedValueOnce(mockSettings);
    render(<Settings />);

    expect(screen.getByText(/Cargando configuración/i)).toBeInTheDocument();
    expect(await screen.findByDisplayValue('QuickMarket Test')).toBeInTheDocument();
    expect(screen.getByDisplayValue('130-00000-1')).toBeInTheDocument();
  });

  it('guarda los cambios y muestra confirmación', async () => {
    vi.mocked(settingsService.getSettings).mockResolvedValueOnce(mockSettings);
    vi.mocked(settingsService.updateSettings).mockResolvedValueOnce({
      ...mockSettings,
      store_name: 'QuickMarket Actualizado',
    });

    render(<Settings />);
    const nameInput = await screen.findByDisplayValue('QuickMarket Test');
    fireEvent.change(nameInput, { target: { value: 'QuickMarket Actualizado' } });

    fireEvent.click(screen.getByRole('button', { name: /Guardar Configuración/i }));

    await waitFor(() => {
      expect(settingsService.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({ store_name: 'QuickMarket Actualizado' }),
      );
    });
    expect(await screen.findByText(/Configuración guardada correctamente/i)).toBeInTheDocument();
  });

  it('muestra un error si falla la carga inicial', async () => {
    vi.mocked(settingsService.getSettings).mockRejectedValueOnce(new Error('Sin conexión'));
    render(<Settings />);

    expect(await screen.findByText(/Sin conexión/i)).toBeInTheDocument();
  });
});
