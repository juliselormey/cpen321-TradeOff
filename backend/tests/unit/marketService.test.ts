import {
  HISTORY_TTL_MS, LIVE_SYMBOLS, MAX_DAILY_POINTS, MAX_ROLLING_POINTS, REFRESH_INTERVAL_MS,
} from '../../src/market/catalog';
import { MarketService } from '../../src/market/service';
import { MarketProviderError, PricePoint, ProviderQuote, QuoteProvider } from '../../src/market/types';

const START = Date.parse('2026-10-23T15:00:00.000Z');
const quote = (price = 100): ProviderQuote => ({
  price, change: 1, percentageChange: 1,
  quoteAsOf: new Date(START).toISOString(),
});
const history: PricePoint[] = [{ timestamp: new Date(START).toISOString(), price: 99 }];

/** Fresh provider mocks for each test; individual cases can override quote batches. */
function providerFixture(fetchQuotes?: QuoteProvider['fetchQuotes']) {
  const fetchHistories = jest.fn((symbols: readonly string[]) =>
    Promise.resolve(Object.fromEntries(symbols.map(symbol => [symbol, history]))));
  const provider: QuoteProvider = {
    fetchQuote: jest.fn(() => Promise.resolve(quote())),
    fetchHistory: jest.fn(() => Promise.resolve(history)),
    fetchHistories,
    ...(fetchQuotes ? { fetchQuotes } : {}),
  };
  return { provider, fetchHistories };
}

describe('market service refresh and cache behavior', () => {
  it.each([
    [null, 'PROVIDER_UNAVAILABLE'],
    ['provider offline', 'PROVIDER_UNAVAILABLE'],
    [new MarketProviderError('PROVIDER_RATE_LIMITED', 'Rate limited', 12_000), 'PROVIDER_RATE_LIMITED'],
  ] as const)('handles a rejected quote batch (%p) and preserves provider error codes', async (reason, code) => {
    const fetchQuotes = jest.fn().mockRejectedValue(reason);
    const { provider } = providerFixture(fetchQuotes);
    const service = new MarketService(provider, () => START);
    await expect(service.getStock('AAPL')).resolves.toMatchObject({
      status: 'unavailable', error: { code },
    });
    expect(fetchQuotes).toHaveBeenCalledTimes(1);
  });


  it('warms batch caches, reads them without fetching, and notifies only active listeners', async () => {
    let now = START;
    const fetchQuotes = jest.fn((symbols: readonly string[]) =>
      Promise.resolve().then(() => Object.fromEntries(symbols.map(symbol => [symbol, quote()])))
    );
    const { provider, fetchHistories } = providerFixture(fetchQuotes);
    const service = new MarketService(provider, () => now);
    const listener = jest.fn();

    await service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(1);
    expect(fetchQuotes).toHaveBeenCalledWith(LIVE_SYMBOLS);

    const unsubscribe = service.subscribe(listener);
    await service.refreshHistories();
    expect(fetchHistories).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);

    const cached = service.getCachedStocks();
    expect(cached).toHaveLength(100);
    expect(cached[0]).toMatchObject({ ticker: LIVE_SYMBOLS[0], currentPrice: '100', status: 'ok' });
    expect(fetchQuotes).toHaveBeenCalledTimes(1);
    expect(fetchHistories).toHaveBeenCalledTimes(1);

    now += REFRESH_INTERVAL_MS + 1;
    await service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    now += REFRESH_INTERVAL_MS + 1;
    await service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(3);
    expect(listener).toHaveBeenCalledTimes(2);

    now += HISTORY_TTL_MS + 1;
    await service.refreshHistories();
    expect(fetchHistories).toHaveBeenCalledTimes(2);
  });

  it('uses single-symbol provider methods and serves repeated stock reads from cache', async () => {
    const fetchQuote = jest.fn(() => Promise.resolve(quote(123)));
    const fetchHistory = jest.fn(() => Promise.resolve(history));
    const service = new MarketService({ fetchQuote, fetchHistory }, () => START);

    const stock = await service.getStock('AAPL');
    expect(stock).toMatchObject({ ticker: 'AAPL', currentPrice: '123', status: 'ok' });
    expect(fetchQuote).toHaveBeenCalledTimes(1);
    expect(fetchHistory).toHaveBeenCalledTimes(1);

    await service.getStock('AAPL');
    expect(fetchQuote).toHaveBeenCalledTimes(1);
    expect(fetchHistory).toHaveBeenCalledTimes(1);
  });

  it('defers a rate-limited cache entry, then refreshes it after its retry time', async () => {
    let now = START;
    let attempts = 0;
    const fetchQuotes = jest.fn((symbols: readonly string[]) => Promise.resolve().then(() => {
      attempts++;
      return Object.fromEntries(symbols.map(symbol => [
        symbol,
        symbol === 'AAPL' && attempts === 1
          ? new MarketProviderError('PROVIDER_RATE_LIMITED', 'Rate limited', 12_000)
          : quote(125),
      ]));
    }));
    const { provider } = providerFixture(fetchQuotes);
    const service = new MarketService(provider, () => now);

    const unavailable = await service.getStock('AAPL');
    expect(unavailable).toMatchObject({
      status: 'unavailable',
      error: { code: 'PROVIDER_RATE_LIMITED', message: 'Rate limited' },
    });
    await service.getStock('AAPL');
    expect(fetchQuotes).toHaveBeenCalledTimes(1);

    now += 12_001;
    const recovered = await service.getStock('AAPL');
    expect(recovered).toMatchObject({ currentPrice: '125', status: 'ok' });
    expect(fetchQuotes).toHaveBeenCalledTimes(2);
  });

  it('serves an empty cache without provider calls, lists stocks, and validates history symbols', async () => {
    const fetchQuote = jest.fn(() => Promise.resolve(quote()));
    const fetchHistory = jest.fn(() => Promise.resolve(history));
    const service = new MarketService({ fetchQuote, fetchHistory }, () => START);

    expect(service.getCachedStocks()).toHaveLength(100);
    expect(service.getCachedStocks()[0]).toMatchObject({
      currentPrice: null, status: 'unavailable', quoteAgeSeconds: null,
      retryAt: null, history: { points: [], status: 'unavailable', error: null },
    });
    expect(fetchQuote).not.toHaveBeenCalled();
    expect(fetchHistory).not.toHaveBeenCalled();

    const stocks = await service.getStocks();
    expect(stocks).toHaveLength(100);
    expect(fetchQuote).toHaveBeenCalledTimes(100);
    expect(fetchHistory).toHaveBeenCalledTimes(100);
    await expect(service.getHistory('AAPL')).resolves.toMatchObject({
      status: 'ok', points: [{ timestamp: history[0]?.timestamp, price: 100 }],
    });
    await expect(service.getHistory('UNKNOWN')).rejects.toThrow('Unsupported market symbol');
    await expect(service.getStock('UNKNOWN')).rejects.toThrow('Unsupported market symbol');
  });

  it('guards the internal cache reader against symbols outside the catalog', () => {
    const service = new MarketService();
    const cacheReader = service as unknown as { cachedStock: (ticker: string) => unknown };

    expect(() => cacheReader.cachedStock('UNKNOWN')).toThrow('Unsupported market symbol');
  });

  it('uses constructor defaults and batch-history refreshes on history reads', async () => {
    const key = process.env.ALPACA_API_KEY_ID;
    const secret = process.env.ALPACA_API_SECRET_KEY;
    try {
      process.env.ALPACA_API_KEY_ID = '';
      process.env.ALPACA_API_SECRET_KEY = '';
      const defaultService = new MarketService();
      await expect(defaultService.getStock('AAPL')).resolves.toMatchObject({
        status: 'unavailable',
        error: { code: 'MARKET_NOT_CONFIGURED' },
        history: { status: 'unavailable', error: { code: 'MARKET_NOT_CONFIGURED' } },
      });
    } finally {
      if (key === undefined) delete process.env.ALPACA_API_KEY_ID;
      else process.env.ALPACA_API_KEY_ID = key;
      if (secret === undefined) delete process.env.ALPACA_API_SECRET_KEY;
      else process.env.ALPACA_API_SECRET_KEY = secret;
    }

    const { provider, fetchHistories } = providerFixture();
    const service = new MarketService(provider, () => START);
    await expect(service.getHistory('AAPL')).resolves.toMatchObject({ status: 'ok', points: history });
    expect(fetchHistories).toHaveBeenCalledTimes(1);
  });

  it('returns stale history points and retry metadata after a history refresh failure', async () => {
    let now = START;
    let fail = false;
    const service = new MarketService({
      fetchQuote: jest.fn(() => Promise.resolve(quote())),
      fetchHistory: jest.fn(() => Promise.resolve().then(() => {
        if (fail) throw new MarketProviderError('PROVIDER_UNAVAILABLE', 'History unavailable', 9_000);
        return history;
      })),
    }, () => now);
    await service.getHistory('AAPL');

    fail = true;
    now += HISTORY_TTL_MS + 1;
    const stale = await service.getHistory('AAPL');
    expect(stale).toMatchObject({
      status: 'stale',
      points: history,
      retryAt: new Date(now + 9_000).toISOString(),
      error: { code: 'PROVIDER_UNAVAILABLE', message: 'History unavailable' },
    });
  });

  it('handles a rejected batch-history request as unavailable without points', async () => {
    const { provider, fetchHistories } = providerFixture();
    fetchHistories.mockRejectedValue(new Error('history batch failed'));
    const service = new MarketService(provider, () => START);

    await expect(service.getHistory('AAPL')).resolves.toMatchObject({
      status: 'unavailable',
      points: [],
      error: { code: 'PROVIDER_UNAVAILABLE' },
    });
    expect(fetchHistories).toHaveBeenCalledTimes(1);
  });

  it('notifies subscribers without letting listener exceptions fail a refresh', async () => {
    const service = new MarketService({
      fetchQuote: jest.fn(() => Promise.resolve(quote())),
      fetchHistory: jest.fn(() => Promise.resolve(history)),
    }, () => START);
    const throwingListener = jest.fn(() => { throw new Error('listener failure'); });
    const listener = jest.fn();
    service.subscribe(throwingListener);
    service.subscribe(listener);

    await service.getStock('AAPL');
    expect(throwingListener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalledTimes(2);

    const unsubscribe = service.subscribe(listener);
    unsubscribe();
  });

  it('records missing and provider-error batch results while preserving the previous quote', async () => {
    let now = START;
    let attempt = 0;
    const fetchQuotes = jest.fn((symbols: readonly string[]) => Promise.resolve().then(() => {
      attempt++;
      if (attempt === 1) return Object.fromEntries(symbols.map(symbol => [symbol, quote(100)]));
      return Object.fromEntries(symbols.filter(symbol => symbol !== 'AAPL' && symbol !== 'MSFT')
        .map(symbol => [symbol, quote(110)]).concat([
          ['MSFT', new MarketProviderError('PROVIDER_AUTH_ERROR', 'Auth rejected', 15_000)] as any,
        ]));
    }));
    const service = new MarketService({
      fetchQuote: jest.fn(() => Promise.resolve(quote())),
      fetchHistory: jest.fn(() => Promise.resolve(history)),
      fetchQuotes,
    }, () => now);
    await service.getStock('AAPL');

    now += REFRESH_INTERVAL_MS + 1;
    await service.refreshQuotes();
    const stocks = service.getCachedStocks();
    expect(stocks.find(stock => stock.ticker === 'AAPL')).toMatchObject({
      currentPrice: '100', status: 'stale',
      error: { code: 'PROVIDER_INVALID_DATA' },
    });
    expect(stocks.find(stock => stock.ticker === 'MSFT')).toMatchObject({
      error: { code: 'PROVIDER_AUTH_ERROR', message: 'Auth rejected' },
      retryAt: new Date(now + 15_000).toISOString(),
    });
    const calls = fetchQuotes.mock.calls.length;
    await service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(calls);

    now += 15_001;
    await service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(calls + 1);
    expect(fetchQuotes.mock.calls.at(-1)?.[0]).toContain('MSFT');
  });

  it('shares in-flight batch refreshes and marks failures from rejected providers stale', async () => {
    let release!: (value: Record<string, ProviderQuote>) => void;
    const pending = new Promise<Record<string, ProviderQuote>>(resolve => { release = resolve; });
    const fetchQuotes = jest.fn(() => pending);
    const service = new MarketService({
      fetchQuote: jest.fn(() => Promise.resolve(quote())),
      fetchHistory: jest.fn(() => Promise.resolve(history)),
      fetchQuotes,
    }, () => START);

    const first = service.refreshQuotes();
    const second = service.refreshQuotes();
    expect(fetchQuotes).toHaveBeenCalledTimes(1);
    release(Object.fromEntries(LIVE_SYMBOLS.map(symbol => [symbol, quote()])));
    await Promise.all([first, second]);
    expect(service.getCachedStocks()[0]).toMatchObject({ status: 'ok', currentPrice: '100' });

    const failureService = new MarketService({
      fetchQuote: jest.fn(() => Promise.resolve(quote())),
      fetchHistory: jest.fn(() => Promise.resolve(history)),
      fetchQuotes: jest.fn().mockRejectedValue(new Error('provider offline')),
    }, () => START);
    await failureService.refreshQuotes();
    expect(failureService.getCachedStocks()[0]).toMatchObject({
      status: 'unavailable', error: { code: 'PROVIDER_UNAVAILABLE' },
    });
  });

  it('rejects older quotes, normalizes daily bars, and caps rolling samples', async () => {
    let now = START;
    let quoteCount = 0;
    const bars = Array.from({ length: MAX_DAILY_POINTS + 5 }, (_, i) => ({
      timestamp: new Date(START - i * 86_400_000).toISOString(),
      price: i + 1,
    }));
    const fetchQuote = jest.fn(() => Promise.resolve().then(() => {
      quoteCount++;
      return {
        ...quote(quoteCount === 2 ? 99 : 100 + quoteCount),
        quoteAsOf: new Date(quoteCount === 2 ? START - 1 : now).toISOString(),
      };
    }));
    const service = new MarketService({
      fetchQuote,
      fetchHistory: jest.fn(() => Promise.resolve(bars)),
    }, () => now);

    await service.getStock('AAPL');
    now += REFRESH_INTERVAL_MS + 1;
    const stale = await service.getStock('AAPL');
    expect(stale).toMatchObject({
      currentPrice: '101', status: 'stale', error: { code: 'PROVIDER_INVALID_DATA' },
    });
    expect(stale.history?.points).toHaveLength(MAX_DAILY_POINTS);
    expect(stale.history?.status).toBe('ok');
    expect(stale.performancePoints).toHaveLength(MAX_DAILY_POINTS);

    for (let i = 0; i < MAX_ROLLING_POINTS + 2; i++) {
      now += REFRESH_INTERVAL_MS + 1;
      quoteCount = i + 10;
      await service.refreshQuotes();
    }
    const latest = service.getCachedStocks()[0];
    expect(latest?.performancePoints).toHaveLength(MAX_DAILY_POINTS + MAX_ROLLING_POINTS);
    expect(latest?.performancePoints.at(-1)).toBe(100 + MAX_ROLLING_POINTS + 12);
  });
});
