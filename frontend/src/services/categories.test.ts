import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQueryMock, type QueryResult } from '../test/supabaseMock';

const from = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => from(table) } }));

const categories = await import('./categories');

let query: ReturnType<typeof createQueryMock>;
const respondWith = (result: QueryResult) => {
  query = createQueryMock(result);
  from.mockReturnValue(query.builder);
};

describe('categories service', () => {
  beforeEach(() => from.mockReset());

  it('lista ordenado por nombre', async () => {
    respondWith({ data: [{ id: 'c1', name: 'Lácteos' }], error: null });
    expect(await categories.listCategories()).toEqual([{ id: 'c1', name: 'Lácteos' }]);
    expect(from).toHaveBeenCalledWith('categories');
    expect(query.argsOf('order')).toEqual(['name', { ascending: true }]);
  });

  it('crea con el nombre sin espacios', async () => {
    respondWith({ data: null, error: null });
    await categories.createCategory('  Bebidas ');
    expect(query.argsOf('insert')).toEqual([[{ name: 'Bebidas' }]]);
  });

  it('rechaza un nombre vacío sin consultar', async () => {
    await expect(categories.createCategory('   ')).rejects.toThrow('obligatorio');
    expect(from).not.toHaveBeenCalled();
  });

  it('elimina por id', async () => {
    respondWith({ data: null, error: null });
    await categories.deleteCategory('c1');
    expect(query.argsOf('eq')).toEqual(['id', 'c1']);
  });
});
