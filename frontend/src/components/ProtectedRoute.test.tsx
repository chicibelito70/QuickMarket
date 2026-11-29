import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

const { ProtectedRoute } = await import('./ProtectedRoute');
const { useAuthStore } = await import('../store/useAuthStore');

type Role = 'admin' | 'supervisor' | 'cashier';

const fakeSession = { user: { id: 'u1' } } as unknown as Session;

const setAuth = (opts: { session?: Session | null; role?: Role; isActive?: boolean; isLoading?: boolean }) => {
  useAuthStore.setState({
    session: opts.session ?? null,
    isLoading: opts.isLoading ?? false,
    profile: opts.role
      ? { id: 'u1', full_name: 'Test', username: 'test', role: opts.role, is_active: opts.isActive ?? true }
      : null,
  });
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Pantalla de login</p>} />
        <Route path="/" element={<ProtectedRoute><p>Inicio</p></ProtectedRoute>} />
        <Route
          path="/employees"
          element={<ProtectedRoute allowedRoles={['admin']}><p>Empleados</p></ProtectedRoute>}
        />
      </Routes>
    </MemoryRouter>,
  );

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('muestra el spinner mientras carga la sesión', () => {
    setAuth({ isLoading: true });
    const { container } = renderAt('/employees');

    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByText('Empleados')).not.toBeInTheDocument();
  });

  it('redirige a /login sin sesión', () => {
    setAuth({ session: null });
    renderAt('/employees');

    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });

  it('redirige a / cuando el rol no está permitido', () => {
    setAuth({ session: fakeSession, role: 'cashier' });
    renderAt('/employees');

    expect(screen.getByText('Inicio')).toBeInTheDocument();
    expect(screen.queryByText('Empleados')).not.toBeInTheDocument();
  });

  it('muestra la página cuando el rol está permitido', () => {
    setAuth({ session: fakeSession, role: 'admin' });
    renderAt('/employees');

    expect(screen.getByText('Empleados')).toBeInTheDocument();
  });

  it('permite rutas sin restricción de rol a cualquier usuario con sesión', () => {
    setAuth({ session: fakeSession, role: 'cashier' });
    renderAt('/');

    expect(screen.getByText('Inicio')).toBeInTheDocument();
  });
});
