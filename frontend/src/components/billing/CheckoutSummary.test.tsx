import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CheckoutSummary } from './CheckoutSummary';

type Props = Parameters<typeof CheckoutSummary>[0];

const baseProps: Props = {
  totals: { subtotal: 5.1, tax: 0.77, total: 5.87 },
  taxRate: 0.15,
  paymentMethod: 'cash',
  onPaymentMethodChange: vi.fn(),
  onConfirm: vi.fn(),
  canConfirm: true,
  isProcessing: false,
  success: false,
  invoiceInfo: null,
};

const renderSummary = (overrides: Partial<Props> = {}) => {
  const props = { ...baseProps, onPaymentMethodChange: vi.fn(), onConfirm: vi.fn(), ...overrides };
  render(<CheckoutSummary {...props} />);
  return props;
};

describe('CheckoutSummary', () => {
  it('muestra subtotal, impuesto con su tasa y total', () => {
    renderSummary();
    expect(screen.getByText('$5.10')).toBeInTheDocument();
    expect(screen.getByText('Impuestos (15%)')).toBeInTheDocument();
    expect(screen.getByText('$0.77')).toBeInTheDocument();
    expect(screen.getByText('$5.87')).toBeInTheDocument();
  });

  it('marca el método de pago elegido y avisa el cambio', () => {
    const props = renderSummary({ paymentMethod: 'card' });

    expect(screen.getByRole('button', { name: 'Tarjeta' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Efectivo' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Transf.' }));
    expect(props.onPaymentMethodChange).toHaveBeenCalledWith('transfer');
  });

  it('confirma la venta', () => {
    const props = renderSummary();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Todo' }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
  });

  it('deshabilita la confirmación sin productos o mientras procesa', () => {
    renderSummary({ canConfirm: false });
    expect(screen.getByRole('button', { name: 'Confirmar Todo' })).toBeDisabled();
  });

  it('muestra "Procesando..." mientras procesa', () => {
    renderSummary({ isProcessing: true });
    expect(screen.getByRole('button', { name: 'Procesando...' })).toBeDisabled();
  });

  it('muestra el aviso de venta exitosa con la ruta del PDF', () => {
    renderSummary({ success: true, invoiceInfo: { folder: 'Facturas/2026-11-28', fileName: 'Factura_INV-1.pdf' } });
    expect(screen.getByRole('status')).toHaveTextContent('¡Venta Exitosa!');
    expect(screen.getByText(/Facturas\/2026-11-28\/Factura_INV-1\.pdf/)).toBeInTheDocument();
  });
});
