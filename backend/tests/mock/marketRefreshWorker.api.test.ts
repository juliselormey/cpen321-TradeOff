import { HISTORY_TTL_MS, REFRESH_INTERVAL_MS } from '../../src/market/catalog';
import { startMarketRefresh } from '../../src/market/refreshWorker';
import { marketService, MarketService } from '../../src/market/service';

function deferred() {
  let resolveDeferred!: () => void;
  const promise = new Promise<void>((resolve) => { resolveDeferred = resolve; });
  return { promise, resolve: resolveDeferred };
}

describe('Mocked API: shared market refresh worker', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('uses the shared market service when no service is provided', async () => {
    const quotes = jest.spyOn(marketService, 'refreshQuotes').mockResolvedValue(undefined);
    const histories = jest.spyOn(marketService, 'refreshHistories').mockResolvedValue(undefined);

    const stop = startMarketRefresh();
    await jest.advanceTimersByTimeAsync(0);

    expect(quotes).toHaveBeenCalledTimes(1);
    expect(histories).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
    expect(quotes).toHaveBeenCalledTimes(2);
    stop();
  });

  it('logs a rejected refresh and reports failures in the refresh error handler', async () => {
    const error = new Error('logger failed');
    jest.mocked(console.error).mockImplementationOnce(() => { throw error; });
    const service = {
      refreshQuotes: jest.fn().mockRejectedValue(new Error('quotes unavailable')),
      refreshHistories: jest.fn().mockResolvedValue(undefined),
    };

    const stop = startMarketRefresh(service as unknown as MarketService);
    await jest.advanceTimersByTimeAsync(0);

    expect(console.error).toHaveBeenCalledWith('Market refresh failed', expect.any(Error));
    expect(console.error).toHaveBeenCalledWith('Market refresh loop failed', error);
    stop();
  });

  it('does not schedule another refresh when stopped during an in-flight request', async () => {
    const pending = deferred();
    const service = {
      refreshQuotes: jest.fn(() => pending.promise),
      refreshHistories: jest.fn().mockResolvedValue(undefined),
    };

    const stop = startMarketRefresh(service as unknown as MarketService);
    await jest.advanceTimersByTimeAsync(0);
    expect(jest.getTimerCount()).toBe(1);

    stop();
    pending.resolve();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS + HISTORY_TTL_MS);

    expect(service.refreshQuotes).toHaveBeenCalledTimes(1);
    expect(service.refreshHistories).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});
