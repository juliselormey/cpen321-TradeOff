import axios from 'axios';
import {
  AlpacaProvider, parseAlpacaBars, parseAlpacaSnapshot,
} from '../../src/market/alpaca';
import { MarketProviderError } from '../../src/market/types';

const NOW = Date.parse('2026-10-23T15:00:00.000Z');
const credentials = () => ({ key: 'key', secret: 'secret' });
const snapshot = (price = 100, timestamp = new Date(NOW).toISOString()) => ({
  latestTrade: { p: price, t: timestamp },
  prevDailyBar: { c: 90 },
});
const axiosError = (status: number, headers?: Record<string, unknown>) => Object.assign(
  new Error(`HTTP ${status}`),
  { isAxiosError: true, response: { status, headers } },
);

describe('Alpaca rate-limit response handling', () => {
  const get = jest.spyOn(axios, 'get');
  const dateNow = jest.spyOn(Date, 'now');

  beforeEach(() => {
    dateNow.mockReturnValue(NOW);
    get.mockReset();
  });

  afterAll(() => {
    get.mockRestore();
    dateNow.mockRestore();
  });

  it.each([
    ['numeric Retry-After', { 'retry-after': '120' }, 120_000],
    ['HTTP-date Retry-After', { 'retry-after': new Date(NOW + 150_000).toUTCString() }, 150_000],
    ['rate-limit reset when Retry-After is invalid', {
      'retry-after': 'not a date',
      'x-ratelimit-reset': String((NOW + 240_000) / 1_000),
    }, 240_000],
    ['minimum wait when headers are missing or invalid', { 'retry-after': 'invalid' }, 60_000],
  ])('maps %s into a bounded retry delay', async (_label, headers, retryAfterMs) => {
    get.mockRejectedValue(axiosError(429, headers));
    const provider = new AlpacaProvider(credentials, () => NOW);

    await expect(provider.fetchQuote('AAPL')).rejects.toMatchObject({
      name: 'MarketProviderError',
      code: 'PROVIDER_RATE_LIMITED',
      message: 'Alpaca rate limit reached.',
      retryAfterMs,
    });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('uses the minimum retry delay when an Axios 429 has no response headers', async () => {
    get.mockRejectedValue(axiosError(429, undefined));
    const provider = new AlpacaProvider(credentials, () => NOW);
    await expect(provider.fetchQuote('AAPL')).rejects.toMatchObject({
      code: 'PROVIDER_RATE_LIMITED', retryAfterMs: 60_000,
    });
  });

  it('parses snapshots from latest trades or the preferred minute/daily bar', () => {
    expect(parseAlpacaSnapshot(snapshot())).toEqual({
      price: 100, change: 10, percentageChange: 11.1111,
      quoteAsOf: new Date(NOW).toISOString(),
    });
    expect(parseAlpacaSnapshot({
      latestTrade: null,
      minuteBar: { c: '12.5', t: new Date(NOW).toISOString() },
      dailyBar: { c: 8, t: new Date(NOW - 1_000).toISOString() },
      prevDailyBar: { c: 0 },
    })).toEqual({
      price: 12.5, change: null, percentageChange: null,
      quoteAsOf: new Date(NOW).toISOString(),
    });
    expect(parseAlpacaSnapshot({
      dailyBar: { c: 8, t: new Date(NOW).toISOString() },
    }).price).toBe(8);
    for (const invalid of [
      null, 'snapshot', {}, { latestTrade: { p: 0, t: new Date(NOW).toISOString() } },
      { latestTrade: { p: 12, t: 'not-a-date' } },
    ]) {
      expect(() => parseAlpacaSnapshot(invalid)).toThrow('unsupported stock snapshot');
    }
  });

  it('validates, sorts, deduplicates, and truncates historical bars', () => {
    expect(() => parseAlpacaBars(null)).toThrow('invalid historical response');
    expect(() => parseAlpacaBars({})).toThrow('invalid historical response');
    expect(parseAlpacaBars({ bars: null })).toEqual([]);
    expect(() => parseAlpacaBars({ bars: {} })).toThrow('invalid historical bar');
    expect(() => parseAlpacaBars({ bars: [{ t: 'bad', c: 1 }] })).toThrow('invalid historical bar');
    expect(() => parseAlpacaBars({ bars: [{ t: new Date(NOW).toISOString(), c: 0 }] }))
      .toThrow('invalid historical bar');

    const times = Array.from({ length: 31 }, (_, i) =>
      new Date(NOW - (30 - i) * 86_400_000).toISOString());
    const points = parseAlpacaBars({
      bars: [
        { t: times[1], c: 2 },
        { t: times[0], c: 1 },
        { t: times[1], c: 3 },
        ...times.slice(2).map((t, i) => ({ t, c: i + 4 })),
      ],
    });
    expect(points).toHaveLength(30);
    expect(points[0]?.timestamp).toBe(times[1]);
    expect(points.find(point => point.timestamp === times[1])?.price).toBe(3);
    expect(points.at(-1)?.timestamp).toBe(times.at(-1));
  });

  it('fetches individual quotes and histories with the expected request options', async () => {
    const provider = new AlpacaProvider(credentials, () => NOW);
    get.mockResolvedValueOnce({ data: snapshot() });
    await expect(provider.fetchQuote('AAPL')).resolves.toMatchObject({ price: 100 });
    expect(get).toHaveBeenLastCalledWith(
      'https://data.alpaca.markets/v2/stocks/AAPL/snapshot',
      expect.objectContaining({
        params: { feed: 'iex' },
        headers: { 'APCA-API-KEY-ID': 'key', 'APCA-API-SECRET-KEY': 'secret' },
        timeout: 4_000, maxRedirects: 0,
      }),
    );

    get.mockResolvedValueOnce({ data: { bars: [] } });
    await expect(provider.fetchHistory('AAPL')).resolves.toEqual([]);
    expect(get).toHaveBeenLastCalledWith(
      'https://data.alpaca.markets/v2/stocks/AAPL/bars',
      expect.objectContaining({ params: expect.objectContaining({ limit: 30, feed: 'iex', timeframe: '1Day' }) }),
    );
  });

  it('maps credential, auth, generic, and existing provider errors correctly', async () => {
    const unconfigured = new AlpacaProvider(() => ({ key: '', secret: 'secret' }), () => NOW);
    await expect(unconfigured.fetchQuote('AAPL')).rejects.toMatchObject({
      code: 'MARKET_NOT_CONFIGURED', retryAfterMs: 60_000,
    });

    const provider = new AlpacaProvider(credentials, () => NOW);
    for (const status of [401, 403]) {
      get.mockRejectedValueOnce(axiosError(status));
      await expect(provider.fetchQuote('AAPL')).rejects.toMatchObject({
        code: 'PROVIDER_AUTH_ERROR', retryAfterMs: 60_000,
      });
    }
    get.mockRejectedValueOnce(axiosError(500));
    await expect(provider.fetchQuote('AAPL')).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE', retryAfterMs: 8_000,
    });
    get.mockRejectedValueOnce(new Error('network down'));
    await expect(provider.fetchQuote('AAPL')).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    const known = new MarketProviderError('PROVIDER_INVALID_DATA', 'known');
    get.mockRejectedValueOnce(known);
    await expect(provider.fetchQuote('AAPL')).rejects.toBe(known);
  });

  it('uses environment credentials and default constructor arguments', async () => {
    const key = process.env.ALPACA_API_KEY_ID;
    const secret = process.env.ALPACA_API_SECRET_KEY;
    try {
      delete process.env.ALPACA_API_KEY_ID;
      delete process.env.ALPACA_API_SECRET_KEY;
      const unconfigured = new AlpacaProvider();
      await expect(unconfigured.fetchHistory('AAPL')).rejects.toMatchObject({
        code: 'MARKET_NOT_CONFIGURED',
      });

      process.env.ALPACA_API_KEY_ID = '  env-key  ';
      process.env.ALPACA_API_SECRET_KEY = ' env-secret ';
      get.mockResolvedValueOnce({ data: snapshot() });
      await expect(new AlpacaProvider().fetchQuote('AAPL')).resolves.toMatchObject({ price: 100 });
      expect(get).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({
        headers: { 'APCA-API-KEY-ID': 'env-key', 'APCA-API-SECRET-KEY': 'env-secret' },
      }));
    } finally {
      if (key === undefined) delete process.env.ALPACA_API_KEY_ID;
      else process.env.ALPACA_API_KEY_ID = key;
      if (secret === undefined) delete process.env.ALPACA_API_SECRET_KEY;
      else process.env.ALPACA_API_SECRET_KEY = secret;
    }
  });

  it('returns an empty result without a request and maps missing credentials per requested ticker', async () => {
    const provider = new AlpacaProvider(() => ({ key: '', secret: '' }), () => NOW);
    await expect(provider.fetchQuotes([])).resolves.toEqual({});
    await expect(provider.fetchHistories([])).resolves.toEqual({});
    expect(get).not.toHaveBeenCalled();

    const quotes = await provider.fetchQuotes(['AAPL', 'MSFT']);
    const histories = await provider.fetchHistories(['AAPL', 'MSFT']);
    for (const result of [quotes, histories]) {
      expect(result.AAPL).toMatchObject({ code: 'MARKET_NOT_CONFIGURED' });
      expect(result.MSFT).toBe(result.AAPL);
    }
    expect(get).not.toHaveBeenCalled();
  });

  it('parses quote batches per ticker and propagates batch-level request failures', async () => {
    const provider = new AlpacaProvider(credentials, () => NOW);
    get.mockResolvedValueOnce({
      data: {
        AAPL: snapshot(100),
        MSFT: { latestTrade: { p: -1, t: new Date(NOW).toISOString() } },
      },
    });
    const results = await provider.fetchQuotes(['AAPL', 'MSFT', 'TSLA']);
    expect(results.AAPL).toMatchObject({ price: 100 });
    expect(results.MSFT).toMatchObject({ code: 'PROVIDER_INVALID_DATA' });
    expect(results.TSLA).toMatchObject({ code: 'PROVIDER_INVALID_DATA' });
    expect(get).toHaveBeenLastCalledWith(
      'https://data.alpaca.markets/v2/stocks/snapshots',
      expect.objectContaining({ params: { symbols: 'AAPL,MSFT,TSLA', feed: 'iex' } }),
    );

    get.mockRejectedValueOnce(axiosError(500));
    await expect(provider.fetchQuotes(['AAPL'])).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
  });

  it('combines history pages, handles absent or invalid symbol bars, and rejects repeating tokens', async () => {
    const provider = new AlpacaProvider(credentials, () => NOW);
    const first = new Date(NOW - 86_400_000).toISOString();
    const second = new Date(NOW).toISOString();
    get.mockResolvedValueOnce({
      data: { bars: { AAPL: [{ t: second, c: 2 }], MSFT: [{ t: 'bad', c: 1 }] }, next_page_token: 'page-2' },
    });
    get.mockResolvedValueOnce({ data: { bars: { AAPL: [{ t: first, c: 1 }] } } });
    const result = await provider.fetchHistories(['AAPL', 'MSFT', 'TSLA']);
    expect(result.AAPL).toEqual([
      { timestamp: first, price: 1 }, { timestamp: second, price: 2 },
    ]);
    expect(result.MSFT).toMatchObject({ code: 'PROVIDER_INVALID_DATA' });
    expect(result.TSLA).toEqual([]);
    expect(get).toHaveBeenNthCalledWith(2, expect.any(String),
      expect.objectContaining({ params: expect.objectContaining({ page_token: 'page-2' }) }));

    get.mockReset();
    get.mockResolvedValue({ data: { bars: {}, next_page_token: 'repeat' } });
    await expect(provider.fetchHistories(['AAPL'])).rejects.toMatchObject({
      code: 'PROVIDER_INVALID_DATA', message: 'Alpaca returned a repeating pagination token.',
    });

    get.mockReset();
    get.mockResolvedValueOnce({ data: { bars: {}, next_page_token: 123 } });
    await expect(provider.fetchHistories(['AAPL'])).resolves.toEqual({ AAPL: [] });

    get.mockReset();
    get.mockResolvedValueOnce({ data: { bars: { AAPL: { malformed: true } } } });
    await expect(provider.fetchHistories(['AAPL'])).resolves.toMatchObject({
      AAPL: { code: 'PROVIDER_INVALID_DATA' },
    });
  });

  it('maps history batch request errors and avoids unsafe prototype ticker lookups', async () => {
    const provider = new AlpacaProvider(credentials, () => NOW);
    get.mockRejectedValueOnce(axiosError(503));
    await expect(provider.fetchHistories(['AAPL'])).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });

    get.mockResolvedValueOnce({ data: JSON.parse('{"__proto__":{"latestTrade":{"p":10,"t":"2026-10-23T15:00:00.000Z"}}}') });
    const quotes = await provider.fetchQuotes(['__proto__']);
    expect(quotes['__proto__']).toMatchObject({ price: 10 });

    get.mockResolvedValueOnce({ data: { bars: JSON.parse('{"__proto__":[{"t":"2026-10-23T15:00:00.000Z","c":10}]}') } });
    const histories = await provider.fetchHistories(['__proto__']);
    expect(histories['__proto__']).toEqual([{ timestamp: '2026-10-23T15:00:00.000Z', price: 10 }]);
  });
});
