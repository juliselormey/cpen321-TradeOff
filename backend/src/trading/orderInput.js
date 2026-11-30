"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseOrder = parseOrder;
const client_1 = require("../generated/prisma/client");
const catalog_1 = require("../market/catalog");
const settlement_1 = require("./settlement");
const MAX_QUANTITY = 1_000_000;
const MAX_PRICE = 1_000_000;
/** Positive, finite, within the cap, and representable by the Decimal(18,4) columns (fractional shares allowed). */
function validAmount(value, max) {
    return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= max
        && new client_1.Prisma.Decimal(value).decimalPlaces() <= 4;
}
function parseOrder(body, type) {
    const raw = typeof body === "object" && body !== null && !Array.isArray(body) ? body : {};
    const { ticker, quantity, limitPrice } = raw;
    const rawSide = raw.side ?? raw.type;
    const sideRaw = typeof rawSide === "string" ? rawSide.toUpperCase() : undefined;
    if (!ticker || typeof ticker !== "string")
        throw new settlement_1.OrderError(400, "Ticker symbol is required");
    const symbol = ticker.toUpperCase();
    if (!catalog_1.LIVE_SYMBOLS.includes(symbol))
        throw new settlement_1.OrderError(400, "Unsupported ticker");
    if (sideRaw !== "BUY" && sideRaw !== "SELL")
        throw new settlement_1.OrderError(400, "Side must be BUY or SELL");
    if (!validAmount(quantity, MAX_QUANTITY)) {
        throw new settlement_1.OrderError(400, "Quantity must be a positive number with at most 4 decimal places");
    }
    if (type === "MARKET" && limitPrice != null) {
        throw new settlement_1.OrderError(400, "Limit price is forbidden for market orders");
    }
    if (type === "LIMIT" && !validAmount(limitPrice, MAX_PRICE)) {
        throw new settlement_1.OrderError(400, "Limit price is required for limit orders and must be positive with at most 4 decimal places");
    }
    // Market orders never reach here with a limit price, so this is null for them.
    return { ticker: symbol, side: sideRaw, type, quantity, limitPrice: typeof limitPrice === "number" ? limitPrice : null };
}
