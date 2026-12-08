import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

const { findEmailByUsername } = await import('./auth');

describe('findEmailByUsername', () => {
  beforeEach(() => rpc.mockReset());

  it('usa la función email_for_username con el nombre sin espacios', async () => {
    rpc.mockResolvedValue({ data: 'ana@market.com', error: null });

    expect(await findEmailByUsername(' ana ')).toBe('ana@market.com');
    expect(rpc).toHaveBeenCalledWith('email_for_username', { p_username: 'ana' });
  });

  it('devuelve null si no existe o está inactivo', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await findEmailByUsername('nadie')).toBeNull();
  });

  it('no consulta con un nombre vacío', async () => {
    expect(await findEmailByUsername('  ')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('lanza el error de Supabase', async () => {
    const error = { message: 'permission denied' };
    rpc.mockResolvedValue({ data: null, error });
    await expect(findEmailByUsername('ana')).rejects.toBe(error);
  });
});
