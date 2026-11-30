import { HISTORY_TTL_MS, REFRESH_INTERVAL_MS } from '../../src/market/catalog';
import { startMarketRefresh } from '../../src/market/refreshWorker';
import { MarketService } from '../../src/market/service';

function deferred<T>() {
  let resolvePromise!: (value: T) => void;
  const promise = new Promise<T>(resolve => { resolvePromise = resolve; });
  return { promise, resolve: resolvePromise };
}

describe('market refresh worker scheduling', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs a failed refresh, runs each dataset on its interval, and clears scheduled timers on stop', async () => {
    const service = {
      refreshQuotes: jest.fn().mockRejectedValue(new Error('quotes unavailable')),
      refreshHistories: jest.fn().mockResolvedValue(undefined),
    };

    const stop = startMarketRefresh(service as unknown as MarketService);
    await jest.advanceTimersByTimeAsync(0);

    expect(service.refreshQuotes).toHaveBeenCalledTimes(1);
    expect(service.refreshHistories).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('Market refresh failed', expect.any(Error));
    expect(jest.getTimerCount()).toBe(2);

    await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
    expect(service.refreshQuotes).toHaveBeenCalledTimes(2);
    expect(service.refreshHistories).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(2);

    stop();
    expect(jest.getTimerCount()).toBe(0);
    await jest.advanceTimersByTimeAsync(HISTORY_TTL_MS);
    expect(service.refreshQuotes).toHaveBeenCalledTimes(2);
    expect(service.refreshHistories).toHaveBeenCalledTimes(1);
  });

  it('does not reschedule an in-flight refresh after stopping', async () => {
    const pending = deferred<void>();
    const service = {
      refreshQuotes: jest.fn(() => pending.promise),
      refreshHistories: jest.fn().mockResolvedValue(undefined),
    };

    const stop = startMarketRefresh(service as unknown as MarketService);
    await jest.advanceTimersByTimeAsync(0);
    expect(jest.getTimerCount()).toBe(1);

    stop();
    expect(jest.getTimerCount()).toBe(0);
    pending.resolve();
    await jest.advanceTimersByTimeAsync(0);

    expect(jest.getTimerCount()).toBe(0);
    expect(service.refreshQuotes).toHaveBeenCalledTimes(1);
    expect(service.refreshHistories).toHaveBeenCalledTimes(1);
  });

  it('uses the shared service when no service argument is provided', async () => {
    const service = {
      refreshQuotes: jest.fn().mockResolvedValue(undefined),
      refreshHistories: jest.fn().mockResolvedValue(undefined),
    };
    let startDefault!: () => () => void;
    jest.doMock('../../src/market/service', () => ({ marketService: service }));
    try {
      jest.isolateModules(() => {
        startDefault = jest.requireActual<typeof import('../../src/market/refreshWorker')>(
          '../../src/market/refreshWorker',
        ).startMarketRefresh;
      });
      const stop = startDefault();
      await jest.advanceTimersByTimeAsync(0);
      expect(service.refreshQuotes).toHaveBeenCalledTimes(1);
      expect(service.refreshHistories).toHaveBeenCalledTimes(1);
      stop();
    } finally {
      jest.dontMock('../../src/market/service');
    }
  });
});
