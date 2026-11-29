import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createQueryMock, type QueryResult } from '../test/supabaseMock';

const from = vi.fn();
vi.mock('../lib/supabase', () => ({ supabase: { from: (table: string) => from(table) } }));

const products = await import('./products');

let query: ReturnType<typeof createQueryMock>;
const respondWith = (result: QueryResult) => {
  query = createQueryMock(result);
  from.mockReturnValue(query.builder);
};

const row = { id: 'p1', name: 'Leche', sku: '750100', category: 'Lácteos', category_id: 'c1', price: '1.50', stock: '45', min_stock: null, tax_rate: '0.1600' };

describe('products service', () => {
  beforeEach(() => from.mockReset());

  describe('listProducts', () => {
    it('ordena por nombre y convierte los montos a número', async () => {
      respondWith({ data: [row], error: null });

      const result = await products.listProducts();

      expect(from).toHaveBeenCalledWith('products');
      expect(query.argsOf('order')).toEqual(['name', { ascending: true }]);
      expect(result).toEqual([{ ...row, price: 1.5, stock: 45, min_stock: 10, tax_rate: 0.16 }]);
    });

    it('usa 18 % y sin categoría si la base aún no tiene esas columnas', async () => {
      const legacy = { id: 'p1', name: 'Leche', sku: '750100', category: 'Lácteos', price: '1.50', stock: '45', min_stock: null };
      respondWith({ data: [legacy], error: null });
      const [p] = await products.listProducts();
      expect(p).toMatchObject({ category_id: null, tax_rate: 0.18 });
    });

    it('permite ordenar por stock', async () => {
      respondWith({ data: [], error: null });
      await products.listProducts('stock');
      expect(query.argsOf('order')).toEqual(['stock', { ascending: true }]);
    });

    it('lanza el error de Supabase', async () => {
      const error = { message: 'permission denied' };
      respondWith({ data: null, error });
      await expect(products.listProducts()).rejects.toBe(error);
    });
  });

  describe('searchProducts', () => {
    it('busca por nombre o SKU con el texto limpio', async () => {
      respondWith({ data: [row], error: null });

      await products.searchProducts('leche');

      expect(query.argsOf('or')).toEqual(['name.ilike.%leche%,sku.ilike.%leche%']);
      expect(query.argsOf('limit')).toEqual([5]);
    });

    it('quita los caracteres que alteran el filtro .or()', async () => {
      respondWith({ data: [], error: null });

      await products.searchProducts('x%,id.neq.0),(name');

      const [filter] = query.argsOf('or') as [string];
      expect(filter).toBe('name.ilike.%x id.neq.0 name%,sku.ilike.%x id.neq.0 name%');
      // Solo queda la coma que separa las dos condiciones.
      expect(filter.split(',')).toHaveLength(2);
      expect(filter).not.toMatch(/[()]/);
    });

    it('no consulta si el texto queda vacío', async () => {
      expect(await products.searchProducts(' ,() % ')).toEqual([]);
      expect(from).not.toHaveBeenCalled();
    });
  });

  describe('findProductBySku', () => {
    it('busca por SKU exacto sin espacios', async () => {
      respondWith({ data: row, error: null });

      const result = await products.findProductBySku(' 750100 ');

      expect(query.argsOf('eq')).toEqual(['sku', '750100']);
      expect(result?.price).toBe(1.5);
    });

    it('devuelve null si no existe', async () => {
      respondWith({ data: null, error: null });
      expect(await products.findProductBySku('000')).toBeNull();
    });
  });

  describe('escritura', () => {
    const input = { name: 'Pan', sku: '750200', category_id: 'c2', price: 2.1, stock: 8, min_stock: 12, tax_rate: 0.18 };

    it('createProduct inserta el producto', async () => {
      respondWith({ data: null, error: null });
      await products.createProduct(input);
      expect(query.argsOf('insert')).toEqual([[input]]);
    });

    it('updateProduct actualiza por id', async () => {
      respondWith({ data: null, error: null });
      await products.updateProduct('p2', input);
      expect(query.argsOf('update')).toEqual([input]);
      expect(query.argsOf('eq')).toEqual(['id', 'p2']);
    });

    it('deleteProduct lanza el error si falla', async () => {
      const error = { message: 'violates foreign key constraint' };
      respondWith({ data: null, error });
      await expect(products.deleteProduct('p1')).rejects.toBe(error);
    });
  });

  describe('borrado lógico', () => {
    const eqCalls = () => query.calls.filter(c => c.method === 'eq').map(c => c.args);

    it('listProducts, searchProducts y findProductBySku excluyen los productos dados de baja', async () => {
      respondWith({ data: [], error: null });
      await products.listProducts();
      expect(eqCalls()).toContainEqual(['is_deleted', false]);

      respondWith({ data: [], error: null });
      await products.searchProducts('leche');
      expect(eqCalls()).toContainEqual(['is_deleted', false]);

      respondWith({ data: null, error: null });
      await products.findProductBySku('750100');
      expect(eqCalls()).toEqual([['sku', '750100'], ['is_deleted', false]]);
    });

    it('deleteProduct marca is_deleted en vez de borrar la fila', async () => {
      respondWith({ data: null, error: null });
      await products.deleteProduct('p1');

      expect(query.argsOf('update')).toEqual([{ is_deleted: true }]);
      expect(query.argsOf('eq')).toEqual(['id', 'p1']);
      expect(query.argsOf('delete')).toBeUndefined();
    });
  });

  it('isLowStock usa 10 como mínimo cuando no hay min_stock', () => {
    expect(products.isLowStock({ stock: 10, min_stock: 0 })).toBe(true);
    expect(products.isLowStock({ stock: 11, min_stock: 0 })).toBe(false);
    expect(products.isLowStock({ stock: 5, min_stock: 5 })).toBe(true);
  });
});
