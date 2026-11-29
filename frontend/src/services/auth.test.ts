import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQueryMock } from '../test/supabaseMock';

const from = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => from(table) } }));

const { findEmailByUsername } = await import('./auth');

describe('findEmailByUsername', () => {
  beforeEach(() => from.mockReset());

  it('devuelve el correo del usuario', async () => {
    const query = createQueryMock({ data: { email: 'ana@market.com' }, error: null });
    from.mockReturnValue(query.builder);

    expect(await findEmailByUsername(' ana ')).toBe('ana@market.com');
    expect(from).toHaveBeenCalledWith('profiles');
    expect(query.argsOf('eq')).toEqual(['username', 'ana']);
  });

  it('devuelve null si no existe', async () => {
    from.mockReturnValue(createQueryMock({ data: null, error: null }).builder);
    expect(await findEmailByUsername('nadie')).toBeNull();
  });

  it('no consulta con un nombre vacío', async () => {
    expect(await findEmailByUsername('  ')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('lanza el error de Supabase', async () => {
    const error = { message: 'permission denied' };
    from.mockReturnValue(createQueryMock({ data: null, error }).builder);
    await expect(findEmailByUsername('ana')).rejects.toBe(error);
  });
});
