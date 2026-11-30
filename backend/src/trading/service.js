"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPosition = getPosition;
exports.getPendingOrders = getPendingOrders;
exports.cancelOrder = cancelOrder;
exports.placeOrder = placeOrder;
const client_1 = require("../generated/prisma/client");
const db_1 = require("../prisma/db");
const trading_1 = require("../config/trading");
const settlement_1 = require("./settlement");
const orderInput_1 = require("./orderInput");
const ZERO = new client_1.Prisma.Decimal(0);
function getPosition(userId, ticker) {
    return db_1.db.$transaction(async (tx) => {
        const [account, position, availableQuantity] = await Promise.all([
            tx.account.findUnique({ where: { userId } }),
            tx.position.findUnique({ where: { userId_ticker: { userId, ticker } } }),
            (0, settlement_1.availableShares)(tx, userId, ticker),
        ]);
        return {
            cashBalance: account ? Number(account.cashBalance) : trading_1.STARTING_BALANCE.toNumber(),
            ownedQuantity: position ? Number(position.quantity) : 0,
            averageCost: position ? Number(position.averageCost) : 0,
            availableQuantity: Math.max(0, Number(availableQuantity)),
        };
    }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.RepeatableRead });
}
async function getPendingOrders(userId) {
    const orders = await db_1.db.order.findMany({ where: { userId, status: "PENDING" }, orderBy: { createdAt: "desc" } });
    return { orders: orders.map(order => ({
            id: order.id, ticker: order.ticker, side: order.side, type: order.type, status: order.status,
            quantity: Number(order.quantity), limitPrice: order.limitPrice ? Number(order.limitPrice) : null,
            reservedCash: order.side === "BUY" && order.limitPrice ? Number(order.quantity.mul(order.limitPrice)) : 0,
            createdAt: order.createdAt.toISOString(),
        })) };
}
function cancelOrder(userId, orderId) {
    return db_1.db.$transaction(async (tx) => {
        // Conditional claim: only one of cancel / worker fill can win a PENDING order.
        const { count } = await tx.order.updateMany({
            where: { id: orderId, userId, status: "PENDING" },
            data: { status: "CANCELLED" },
        });
        if (count === 0) {
            const exists = await tx.order.findFirst({ where: { id: orderId, userId } });
            throw exists
                ? new settlement_1.OrderError(409, "Only pending orders can be cancelled")
                : new settlement_1.OrderError(404, "Order not found");
        }
        const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
        if (order.side === "BUY" && order.limitPrice) {
            const release = order.quantity.mul(order.limitPrice);
            await tx.account.update({ where: { userId }, data: { cashBalance: { increment: release } } });
            return release.toNumber();
        }
        return 0;
    });
}
async function placeOrder(userId, type, body) {
    const input = (0, orderInput_1.parseOrder)(body, type);
    const price = await (0, settlement_1.getServerPrice)(input.ticker);
    return (0, settlement_1.runSerializable)(tx => placeOrderTx(tx, userId, input, price));
}
async function placeOrderTx(tx, userId, o, price) {
    const qty = new client_1.Prisma.Decimal(o.quantity);
    const limit = o.limitPrice != null ? new client_1.Prisma.Decimal(o.limitPrice) : null;
    // A limit order always has a limit price (validated in parseOrder).
    if (o.type === "LIMIT" && limit === null)
        throw new settlement_1.OrderError(400, "Limit price is required for limit orders");
    const fills = o.type === "MARKET" || (limit !== null && (o.side === "BUY" ? price.lte(limit) : price.gte(limit)));
    const account = await tx.account.upsert({
        where: { userId },
        create: { userId, cashBalance: trading_1.STARTING_BALANCE, startingBalance: trading_1.STARTING_BALANCE },
        update: {},
    });
    if (o.side === "BUY") {
        const hold = qty.mul(limit ?? price);
        if (account.cashBalance.lt(hold))
            throw new settlement_1.OrderError(400, "Insufficient cash balance");
        await tx.account.update({ where: { userId }, data: { cashBalance: { decrement: hold } } });
    }
    else if ((await (0, settlement_1.availableShares)(tx, userId, o.ticker)).lt(qty)) {
        throw new settlement_1.OrderError(400, "Insufficient shares owned");
    }
    const order = await tx.order.create({
        data: {
            userId, ticker: o.ticker, side: o.side, type: o.type,
            status: "PENDING", quantity: qty, limitPrice: limit,
        },
    });
    if (fills)
        await (0, settlement_1.fillOrder)(tx, order, price);
    const [acct, pos, available] = await Promise.all([
        tx.account.findUniqueOrThrow({ where: { userId } }),
        tx.position.findUnique({ where: { userId_ticker: { userId, ticker: o.ticker } } }),
        (0, settlement_1.availableShares)(tx, userId, o.ticker),
    ]);
    return {
        status: fills ? "FILLED" : "PENDING",
        orderId: order.id,
        executedPrice: fills ? price.toNumber() : null,
        cashBalance: acct.cashBalance.toNumber(),
        ownedQuantity: (pos?.quantity ?? ZERO).toNumber(),
        availableQuantity: available.toNumber(),
        message: fills
            ? `${o.type} ${o.side} filled @ $${price}`
            : `${o.type} ${o.side} placed @ $${limit} (${o.side === "BUY" ? "funds" : "shares"} reserved)`,
    };
}
