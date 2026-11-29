import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { createQueryMock } from '../test/supabaseMock';

const from = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => from(table) } }));
vi.mock('../lib/api', () => ({
  api: {
    post: (...args: unknown[]) => post(...args),
    patch: (...args: unknown[]) => patch(...args),
  },
}));

const employees = await import('./employees');

const apiError = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response);
};

const createInput = {
  email: 'ana@market.com', password: 'secreta123', full_name: 'Ana', username: 'ana', role: 'cashier' as const,
};

describe('employees service', () => {
  beforeEach(() => {
    from.mockReset();
    post.mockReset();
    patch.mockReset();
  });

  it('listEmployees lee profiles ordenado por nombre', async () => {
    const query = createQueryMock({ data: [{ id: 'u1' }], error: null });
    from.mockReturnValue(query.builder);

    expect(await employees.listEmployees()).toEqual([{ id: 'u1' }]);
    expect(from).toHaveBeenCalledWith('profiles');
    expect(query.argsOf('order')).toEqual(['full_name', { ascending: true }]);
  });

  it('createEmployee envía los datos al backend', async () => {
    post.mockResolvedValue({ data: {} });
    await employees.createEmployee(createInput);
    expect(post).toHaveBeenCalledWith('/api/employees', createInput);
  });

  it('traduce el error de correo duplicado', async () => {
    post.mockRejectedValue(apiError(400, { error: 'A user with this email address has already been registered' }));
    await expect(employees.createEmployee(createInput)).rejects.toThrow('Este correo ya está registrado en el sistema.');
  });

  it('traduce el error de usuario duplicado al actualizar', async () => {
    patch.mockRejectedValue(apiError(400, { error: 'duplicate key value violates unique constraint "profiles_username_key"' }));
    await expect(
      employees.updateEmployee('u1', { full_name: 'Ana', username: 'ana', role: 'cashier', is_active: true }),
    ).rejects.toThrow('Este nombre de usuario ya está en uso.');
  });

  it('updateEmployee codifica el id en la URL', async () => {
    patch.mockResolvedValue({ data: {} });
    await employees.updateEmployee('a/b', { full_name: 'Ana', username: null, role: 'admin', is_active: false });
    expect(patch).toHaveBeenCalledWith('/api/employees/a%2Fb', {
      full_name: 'Ana', username: null, role: 'admin', is_active: false,
    });
  });
});
