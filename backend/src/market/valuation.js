"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceUnavailableError = exports.STARTING_BALANCE = void 0;
exports.loadPrices = loadPrices;
exports.valuePortfolio = valuePortfolio;
const trading_1 = require("../config/trading");
const client_1 = require("../generated/prisma/client");
const service_1 = require("./service");
const ZERO = new client_1.Prisma.Decimal(0);
var trading_2 = require("../config/trading");
Object.defineProperty(exports, "STARTING_BALANCE", { enumerable: true, get: function () { return trading_2.STARTING_BALANCE; } });
class PriceUnavailableError extends Error {
    ticker;
    constructor(ticker) {
        super(`Price unavailable for ${ticker}`);
        this.ticker = ticker;
    }
}
exports.PriceUnavailableError = PriceUnavailableError;
/** One request per distinct ticker, served from the shared market cache. Only fresh, valid prices are usable; stale/unavailable prices map to null. */
async function loadPrices(tickers) {
    const symbols = Array.from(new Set(tickers));
    return new Map(await Promise.all(symbols.map(async (ticker) => {
        try {
            const stock = await service_1.marketService.getStock(ticker);
            const price = stock.status !== "ok" || stock.currentPrice == null
                ? null
                : new client_1.Prisma.Decimal(stock.currentPrice);
            return [ticker, price?.greaterThan(0) ? price : null];
        }
        catch {
            return [ticker, null];
        }
    })));
}
/** Throws PriceUnavailableError when a held ticker has no price. */
function valuePortfolio(input, prices) {
    const cash = input.account?.cashBalance ?? trading_1.STARTING_BALANCE;
    const starting = input.account?.startingBalance ?? trading_1.STARTING_BALANCE;
    let reservedCash = ZERO;
    for (const order of input.pendingBuyOrders) {
        if (order.limitPrice) {
            const orderValue = order.quantity.times(order.limitPrice.valueOf());
            reservedCash = reservedCash.plus(orderValue.valueOf());
        }
    }
    let holdingsValue = ZERO;
    const holdings = [];
    for (const position of input.positions) {
        if (!position.quantity.greaterThan(0))
            continue;
        const price = prices.get(position.ticker);
        if (!price)
            throw new PriceUnavailableError(position.ticker);
        const value = position.quantity.times(price.valueOf());
        holdingsValue = holdingsValue.plus(value.valueOf());
        holdings.push({
            ticker: position.ticker, quantity: position.quantity, price, value,
            averageCost: position.averageCost ?? null,
            profitLoss: position.averageCost ? price.minus(position.averageCost.valueOf()).times(position.quantity.valueOf()) : null,
        });
    }
    const cashWithReserve = cash.plus(reservedCash.valueOf());
    const totalValue = cashWithReserve.plus(holdingsValue.valueOf());
    const profitLoss = totalValue.minus(starting.valueOf());
    const share = (amount) => (totalValue.greaterThan(0) ? amount.dividedBy(totalValue.valueOf()).times(100).toNumber() : 0);
    return {
        cash, reservedCash, holdingsValue, totalValue, profitLoss, holdings,
        returnPercent: starting.greaterThan(0) ? profitLoss.dividedBy(starting.valueOf()).times(100) : null,
        allocation: [{ label: "Cash", percent: share(cashWithReserve) },
            ...holdings.map(h => ({ label: h.ticker, percent: share(h.value) }))],
    };
}
