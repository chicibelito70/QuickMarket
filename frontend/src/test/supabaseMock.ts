export interface QueryResult {
  data: unknown;
  error: unknown;
}

export interface RecordedCall {
  method: string;
  args: unknown[];
}

const CHAIN_METHODS = [
  'select', 'insert', 'update', 'delete',
  'eq', 'or', 'gte', 'lte', 'order', 'limit', 'single', 'maybeSingle',
] as const;

/**
 * Imita el query builder de supabase-js: cada método se encadena, se registra
 * y al hacer `await` resuelve con `result`.
 */
export const createQueryMock = (result: QueryResult) => {
  const calls: RecordedCall[] = [];
  const builder: Record<string, unknown> = {};

  for (const method of CHAIN_METHODS) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
  }
  builder.then = (onFulfilled: (value: QueryResult) => unknown, onRejected?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);

  /** Argumentos de la primera llamada a `method`, o undefined si no se llamó. */
  const argsOf = (method: string) => calls.find(c => c.method === method)?.args;

  return { builder, calls, argsOf };
};
