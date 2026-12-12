import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmployeeFormModal } from './EmployeeFormModal';
import type { EmployeeFormState } from './employeeForm';

const form: EmployeeFormState = {
  full_name: 'Admin', email: 'admin@market.com', username: 'admin', password: '', role: 'admin', is_active: true,
};

const renderModal = (isSelf: boolean) =>
  render(<EmployeeFormModal isEditing isSelf={isSelf} form={form} saving={false} onChange={vi.fn()} onSubmit={vi.fn()} onClose={vi.fn()} />);

describe('EmployeeFormModal', () => {
  it('al editar su propio perfil, el admin no puede cambiar su rol ni desactivarse', () => {
    renderModal(true);
    for (const name of ['Cajero', 'Superv.', 'Admin']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.queryByRole('switch', { name: 'Estado de acceso' })).not.toBeInTheDocument();
    expect(screen.getByText(/No puedes cambiar tu propio rol/)).toBeInTheDocument();
  });

  it('al editar a otro empleado, rol y estado se pueden cambiar', () => {
    renderModal(false);
    expect(screen.getByRole('button', { name: 'Cajero' })).toBeEnabled();
    expect(screen.getByRole('switch', { name: 'Estado de acceso' })).toBeInTheDocument();
  });
});
