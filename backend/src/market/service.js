"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.marketService = exports.MarketService = void 0;
const catalog_1 = require("./catalog");
const alpaca_1 = require("./alpaca");
const types_1 = require("./types");
const byTime = (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp);
const toIso = (ms) => (ms == null ? null : new Date(ms).toISOString());
class MarketService {
    provider;
    now;
    prices = new Map();
    histories = new Map();
    rolling = new Map();
    inFlight = new Map();
    blockedUntil = 0;
    providerIssue = null;
    listeners = new Set();
    subscribe(listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }
    changed() {
        for (const listener of this.listeners) {
            try {
                listener();
            }
            catch { /* Delivery cannot fail a cache refresh. */ }
        }
    }
    /** Pure cache read: connecting clients never cause extra Alpaca requests. */
    getCachedStocks() {
        return catalog_1.STOCK_CATALOG.map(stock => this.cachedStock(stock.ticker));
    }
    async refreshQuotes() {
        await Promise.all(catalog_1.LIVE_SYMBOLS.map(symbol => this.ensurePrice(symbol)));
    }
    async refreshHistories() {
        await Promise.all(catalog_1.LIVE_SYMBOLS.map(symbol => this.ensureHistory(symbol)));
    }
    constructor(provider = new alpaca_1.AlpacaProvider(), 
    // Resolve Date.now at call time so fake clocks installed after module import
    // can advance cache expiry in tests. Runtime behavior remains wall-clock time.
    now = () => Date.now()) {
        this.provider = provider;
        this.now = now;
    }
    getStocks() {
        return Promise.all(catalog_1.STOCK_CATALOG.map(stock => this.getStock(stock.ticker)));
    }
    async getStock(ticker) {
        if (!catalog_1.LIVE_SYMBOLS.includes(ticker))
            throw new Error('Unsupported market symbol');
        await Promise.all([this.ensurePrice(ticker), this.ensureHistory(ticker)]);
        return this.cachedStock(ticker);
    }
    cachedStock(ticker) {
        const stock = catalog_1.STOCK_CATALOG.find(item => item.ticker === ticker);
        if (!stock)
            throw new Error('Unsupported market symbol');
        const cached = this.prices.get(ticker);
        const quote = cached?.value;
        const issue = cached?.issue ?? null;
        const history = this.historyResult(ticker);
        return {
            ticker: stock.ticker, companyName: stock.companyName,
            currency: 'USD', isFavorite: stock.isFavorite,
            currentPrice: quote ? String(quote.price) : null,
            change: quote?.change != null ? String(quote.change) : null,
            percentageChange: quote?.percentageChange ?? null,
            performancePoints: history.points.map(point => point.price),
            historySource: history.points.length ? 'alpaca' : 'unavailable', history,
            source: 'alpaca', feed: 'iex',
            status: quote ? (issue ? 'stale' : 'ok') : 'unavailable',
            quoteAsOf: quote?.quoteAsOf ?? null,
            fetchedAt: toIso(cached?.fetchedAt),
            quoteAgeSeconds: quote ? Math.max(0, Math.floor((this.now() - Date.parse(quote.quoteAsOf)) / 1_000)) : null,
            retryAt: issue ? toIso(cached?.nextAttemptAt) : null,
            error: issue,
        };
    }
    async getHistory(ticker) {
        if (!catalog_1.LIVE_SYMBOLS.includes(ticker))
            throw new Error('Unsupported market symbol');
        await this.ensureHistory(ticker);
        return this.historyResult(ticker);
    }
    acceptQuote(symbol, quote, previous) {
        if (previous && Date.parse(quote.quoteAsOf) < Date.parse(previous.quoteAsOf)) {
            throw new types_1.MarketProviderError('PROVIDER_INVALID_DATA', 'Alpaca returned an older snapshot.');
        }
        this.appendSample(symbol, { timestamp: quote.quoteAsOf, price: quote.price });
        return quote;
    }
    normalizeHistory(points) {
        return [...points].sort(byTime).slice(-catalog_1.MAX_DAILY_POINTS);
    }
    async ensurePrice(symbol) {
        const fetchQuotes = this.provider.fetchQuotes?.bind(this.provider);
        if (fetchQuotes) {
            return this.refreshBatch('prices', this.prices, catalog_1.REFRESH_INTERVAL_MS, fetchQuotes, (ticker, quote, previous) => this.acceptQuote(ticker, quote, previous));
        }
        const entry = this.entry(this.prices, symbol);
        await this.refresh(`price:${symbol}`, entry, catalog_1.REFRESH_INTERVAL_MS, async () => this.acceptQuote(symbol, await this.provider.fetchQuote(symbol), entry.value));
    }
    async ensureHistory(symbol) {
        const fetchHistories = this.provider.fetchHistories?.bind(this.provider);
        if (fetchHistories) {
            return this.refreshBatch('histories', this.histories, catalog_1.HISTORY_TTL_MS, fetchHistories, (_ticker, points) => this.normalizeHistory(points));
        }
        await this.refresh(`history:${symbol}`, this.entry(this.histories, symbol), catalog_1.HISTORY_TTL_MS, async () => this.normalizeHistory(await this.provider.fetchHistory(symbol)));
    }
    entry(cache, symbol) {
        let entry = cache.get(symbol);
        if (!entry) {
            entry = { value: null, fetchedAt: null, nextAttemptAt: 0, issue: null };
            cache.set(symbol, entry);
        }
        return entry;
    }
    /** True when the entry must not be refreshed yet (backoff, or a provider-wide block). */
    isDeferred(entry) {
        if (this.now() < entry.nextAttemptAt)
            return true;
        if (this.now() < this.blockedUntil) {
            entry.issue = this.providerIssue;
            entry.nextAttemptAt = this.blockedUntil;
            return true;
        }
        return false;
    }
    // One batch warms every due catalog entry. Individual-stock and list routes
    // share both the in-flight promise and per-symbol caches.
    async refreshBatch(key, cache, ttl, fetch, accept) {
        const pending = this.inFlight.get(key);
        if (pending)
            return pending;
        const due = [];
        for (const symbol of catalog_1.LIVE_SYMBOLS) {
            const entry = this.entry(cache, symbol);
            if (!this.isDeferred(entry))
                due.push([symbol, entry]);
        }
        if (!due.length)
            return;
        const work = (async () => {
            let results;
            try {
                results = new Map(Object.entries(await fetch(due.map(([symbol]) => symbol))));
            }
            catch (error) {
                const failure = error instanceof Error ? error : new Error('Market provider request failed', { cause: error });
                await Promise.all(due.map(([, entry]) => this.load(entry, ttl, () => Promise.reject(failure))));
                return;
            }
            await Promise.all(due.map(([symbol, entry]) => this.load(entry, ttl, () => {
                const value = results.get(symbol);
                if (value === undefined)
                    throw new types_1.MarketProviderError('PROVIDER_INVALID_DATA', `No Alpaca data for ${symbol}.`);
                if (value instanceof types_1.MarketProviderError)
                    throw value;
                return Promise.resolve(accept(symbol, value, entry.value));
            })));
        })();
        this.inFlight.set(key, work);
        try {
            await work;
        }
        finally {
            this.inFlight.delete(key);
            this.changed();
        }
    }
    async refresh(key, entry, ttl, load) {
        const pending = this.inFlight.get(key);
        if (pending)
            return pending;
        if (this.isDeferred(entry))
            return;
        const work = this.load(entry, ttl, load);
        this.inFlight.set(key, work);
        try {
            await work;
        }
        finally {
            this.inFlight.delete(key);
            this.changed();
        }
    }
    async load(entry, ttl, load) {
        try {
            entry.value = await load();
            entry.fetchedAt = this.now();
            entry.issue = null;
            entry.nextAttemptAt = this.now() + ttl;
        }
        catch (error) {
            const failure = error instanceof types_1.MarketProviderError
                ? error
                : new types_1.MarketProviderError('PROVIDER_UNAVAILABLE', 'Alpaca market data is temporarily unavailable.');
            entry.issue = { code: failure.code, message: failure.message };
            entry.nextAttemptAt = this.now() + Math.max(catalog_1.REFRESH_INTERVAL_MS, failure.retryAfterMs);
            if (['PROVIDER_RATE_LIMITED', 'PROVIDER_AUTH_ERROR', 'MARKET_NOT_CONFIGURED'].includes(failure.code)) {
                this.blockedUntil = Math.max(this.blockedUntil, entry.nextAttemptAt);
                this.providerIssue = entry.issue;
            }
        }
    }
    appendSample(symbol, point) {
        let samples = this.rolling.get(symbol);
        if (!samples) {
            samples = new Map();
            this.rolling.set(symbol, samples);
        }
        // Same trade timestamp is one observation, even during weekends/closed hours.
        samples.set(point.timestamp, point);
        const times = [...samples.keys()].sort((a, b) => Date.parse(a) - Date.parse(b));
        for (const time of times.slice(0, Math.max(0, times.length - catalog_1.MAX_ROLLING_POINTS)))
            samples.delete(time);
    }
    historyResult(symbol) {
        const entry = this.histories.get(symbol);
        const combined = new Map();
        for (const point of entry?.value ?? [])
            combined.set(point.timestamp, { ...point });
        for (const point of this.rolling.get(symbol)?.values() ?? [])
            combined.set(point.timestamp, { ...point });
        const points = [...combined.values()].sort(byTime);
        return {
            symbol, feed: 'iex', points,
            dailyBarsUpdatedAt: toIso(entry?.fetchedAt),
            status: points.length ? (entry?.issue ? 'stale' : 'ok') : 'unavailable',
            retryAt: entry?.issue ? toIso(entry.nextAttemptAt) : null,
            error: entry?.issue ?? null,
        };
    }
}
exports.MarketService = MarketService;
exports.marketService = new MarketService();
