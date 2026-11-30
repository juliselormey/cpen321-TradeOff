"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderError = void 0;
exports.getServerPrice = getServerPrice;
exports.runSerializable = runSerializable;
exports.availableShares = availableShares;
exports.fillOrder = fillOrder;
const client_1 = require("../generated/prisma/client");
const db_1 = require("../prisma/db");
const dbErrors_1 = require("../util/dbErrors");
const service_1 = require("../market/service");
const transactionalDb = db_1.db;
const ZERO = new client_1.Prisma.Decimal(0);
class OrderError extends Error {
    status;
    constructor(status, message, options) {
        super(message, options);
        this.status = status;
    }
}
exports.OrderError = OrderError;
/**
 * Server-side price from Alpaca. Call this BEFORE opening a transaction.
 * Only fresh quotes (status "ok") are tradable: a stale quote means Alpaca refreshes are failing.
 * Unknown symbols and provider failures both surface as "price unavailable".
 */
async function getServerPrice(ticker) {
    const unavailable = `Price unavailable for ${ticker}`;
    try {
        const stock = await service_1.marketService.getStock(ticker);
        if (stock.status === "ok" && stock.currentPrice) {
            const price = new client_1.Prisma.Decimal(stock.currentPrice);
            if (price.greaterThan(0))
                return price;
        }
    }
    catch (error) {
        throw new OrderError(503, unavailable, { cause: error });
    }
    throw new OrderError(503, unavailable);
}
/** Runs a Serializable transaction, retrying write conflicts (Prisma P2034) so concurrent orders resolve cleanly. */
async function runSerializable(work, attempts = 10) {
    const options = { isolationLevel: "Serializable" };
    for (let attempt = 1; attempt < attempts; attempt++) {
        try {
            return await transactionalDb.$transaction(work, options);
        }
        catch (error) {
            if (!(0, dbErrors_1.hasErrorCode)(error, "P2034"))
                throw error;
        }
    }
    return transactionalDb.$transaction(work, options);
}
async function availableShares(tx, userId, ticker) {
    const [position, pending] = await Promise.all([
        tx.position.findUnique({ where: { userId_ticker: { userId, ticker } } }),
        tx.order.aggregate({
            _sum: { quantity: true },
            where: { userId, ticker, side: "SELL", status: "PENDING" },
        }),
    ]);
    return (position?.quantity ?? ZERO).minus(pending._sum.quantity ?? ZERO);
}
/**
 * Settles a PENDING order at `price`. Returns false if the order was no longer
 * PENDING (e.g. cancelled while the worker was running). Throws on bad state,
 * which rolls the whole transaction back, including the status claim.
 */
async function fillOrder(tx, order, price) {
    const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "FILLED", executedPrice: price },
    });
    if (claimed.count === 0)
        return false;
    const { userId, ticker, side, quantity: qty } = order;
    const posKey = { userId_ticker: { userId, ticker } };
    const cost = qty.mul(price);
    const position = await tx.position.findUnique({ where: posKey });
    if (side === "BUY") {
        // Cash held at placement: limit orders hold at the limit, market orders (no limit) at the fill price.
        const refund = qty.mul(order.limitPrice ?? price).minus(cost);
        if (!refund.isZero()) {
            await tx.account.update({ where: { userId }, data: { cashBalance: { increment: refund } } });
        }
        const owned = position?.quantity ?? ZERO;
        const newQty = owned.plus(qty);
        const newAvg = owned.mul(position?.averageCost ?? ZERO).plus(cost).div(newQty);
        await tx.position.upsert({
            where: posKey,
            create: { userId, ticker, quantity: newQty, averageCost: newAvg },
            update: { quantity: newQty, averageCost: newAvg },
        });
    }
    else {
        if (!position || position.quantity.lt(qty))
            throw new OrderError(409, "Position missing for fill");
        const remaining = position.quantity.minus(qty);
        if (remaining.isZero())
            await tx.position.delete({ where: posKey });
        else
            await tx.position.update({ where: posKey, data: { quantity: remaining } });
        await tx.account.update({ where: { userId }, data: { cashBalance: { increment: cost } } });
    }
    await tx.trade.create({
        data: { userId, ticker, type: side, quantity: qty, pricePerShare: price, totalAmount: cost },
    });
    return true;
}
