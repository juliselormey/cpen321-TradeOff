/**
 * Stand-in for src/prisma/db where every model method is a jest.fn().
 * Used only by the mocked suite, for failure injection (database down, write conflicts).
 * Real database behaviour is covered against MySQL in the unmocked suite.
 *
 * Load this factory with typed jest.requireActual inside jest.mock so Jest's hoisting stays intact.
 */
export function mockDbModule() {
  const cache = new Map<string, unknown>();
  const model = () => {
    const methods = new Map<string, jest.Mock>();
    return new Proxy({}, {
      get: (_target, op) => {
        if (typeof op !== 'string') return undefined;
        let fn = methods.get(op);
        if (!fn) { fn = jest.fn(); methods.set(op, fn); }
        return fn;
      },
    });
  };
  const db = new Proxy({}, {
    get: (_target, key) => {
      if (typeof key !== 'string') return undefined;
      let value = cache.get(key);
      if (!value) { value = key.startsWith('$') ? jest.fn() : model(); cache.set(key, value); }
      return value;
    },
  });
  return { db };
}

/** Execute route snapshot callbacks against the same mocked model methods. */
export function mockTransactions(db: unknown): void {
  const { $transaction } = db as { $transaction: unknown };
  if (!jest.isMockFunction($transaction)) throw new Error("Expected a mocked database transaction");
  $transaction.mockImplementation(
    (work: ((tx: unknown) => unknown) | Promise<unknown>[]) =>
      typeof work === 'function' ? work(db) : Promise.all(work),
  );
}
