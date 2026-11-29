import { describe, it, expect } from 'vitest';
import { calculatePayment, validateInvoiceCustomer } from './invoiceHelpers';

describe('validateInvoiceCustomer', () => {
  it('exige nombre y RNC para crédito fiscal', () => {
    expect(validateInvoiceCustomer('fiscal', { name: 'Sol SRL', rnc: '' })).toMatch(/obligatorio/);
    expect(validateInvoiceCustomer('fiscal', { name: '  ', rnc: '101' })).toMatch(/obligatorio/);
    expect(validateInvoiceCustomer('fiscal', { name: 'Sol SRL', rnc: '101' })).toBeNull();
  });

  it('no exige datos para ticket ni consumidor final', () => {
    expect(validateInvoiceCustomer('normal', { name: '', rnc: '' })).toBeNull();
    expect(validateInvoiceCustomer('consumidor', { name: '', rnc: '' })).toBeNull();
  });
});

describe('calculatePayment', () => {
  it('calcula el cambio en efectivo', () => {
    expect(calculatePayment(17.7, '20', true)).toEqual({ received: 20, change: 2.3 });
  });

  it('asume el total exacto si no se indicó o es menor al total', () => {
    expect(calculatePayment(17.7, '', true)).toEqual({ received: 17.7, change: 0 });
    expect(calculatePayment(17.7, '10', true)).toEqual({ received: 17.7, change: 0 });
  });

  it('con tarjeta no hay cambio aunque se haya escrito un monto', () => {
    expect(calculatePayment(17.7, '50', false)).toEqual({ received: 17.7, change: 0 });
  });
});
