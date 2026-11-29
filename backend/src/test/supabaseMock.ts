import { vi } from 'vitest';

export interface QueryResult {
  data: unknown;
  error: unknown;
}

const CHAIN_METHODS = [
  'select', 'insert', 'update', 'upsert', 'delete', 'eq', 'gte', 'lte', 'in', 'order', 'limit', 'single', 'maybeSingle',
] as const;

/** Query builder falso: cada método se encadena y `await` resuelve con `result`. */
export const createQuery = (result: QueryResult) => {
  const builder: Record<string, unknown> = {};
  for (const method of CHAIN_METHODS) {
    builder[method] = vi.fn(() => builder);
  }
  builder.then = (onFulfilled: (v: QueryResult) => unknown, onRejected?: (r: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);
  return builder;
};

/** Cliente de Supabase falso con las funciones que usa el backend. */
export const createSupabaseMock = () => ({
  from: vi.fn(),
  rpc: vi.fn(),
  auth: {
    getUser: vi.fn(),
    admin: {
      createUser: vi.fn(),
      updateUserById: vi.fn(),
    },
  },
});

export type SupabaseMock = ReturnType<typeof createSupabaseMock>;
