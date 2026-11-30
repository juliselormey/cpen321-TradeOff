import { Prisma } from "../generated/prisma/client";
import { db } from "../prisma/db";
import { hasErrorCode } from "../util/dbErrors";
import { marketService } from "../market/service";

export type Tx = Prisma.TransactionClient;
export interface OrderToFill {
    id: string;
    userId: string;
    ticker: string;
    side: "BUY" | "SELL";
    quantity: Prisma.Decimal;
    limitPrice: { valueOf(): string } | null;
}
interface SerializableOptions {
    isolationLevel: "Serializable";
}
const transactionalDb: {
    $transaction<T>(work: (tx: Tx) => Promise<T>, options: SerializableOptions): Promise<T>;
} = db;
const ZERO = new Prisma.Decimal(0);

export class OrderError extends Error {
    constructor(public status: number, message: string, options?: ErrorOptions) {
        super(message, options);
    }
}

/**
 * Server-side price from Alpaca. Call this BEFORE opening a transaction.
 * Only fresh quotes (status "ok") are tradable: a stale quote means Alpaca refreshes are failing.
 * Unknown symbols and provider failures both surface as "price unavailable".
 */
export async function getServerPrice(ticker: string): Promise<Prisma.Decimal> {
    const unavailable = `Price unavailable for ${ticker}`;
    try {
        const stock = await marketService.getStock(ticker);
        if (stock.status === "ok" && stock.currentPrice) {
            const price = new Prisma.Decimal(stock.currentPrice);
            if (price.greaterThan(0)) return price;
        }
    } catch (error) {
        throw new OrderError(503, unavailable, { cause: error });
    }
    throw new OrderError(503, unavailable);
}

/** Runs a Serializable transaction, retrying write conflicts (Prisma P2034) so concurrent orders resolve cleanly. */
export async function runSerializable<T>(work: (tx: Tx) => Promise<T>, attempts = 10): Promise<T> {
    const options: SerializableOptions = { isolationLevel: "Serializable" };
    for (let attempt = 1; attempt < attempts; attempt++) {
        try {
            return await transactionalDb.$transaction(work, options);
        } catch (error) {
            if (!hasErrorCode(error, "P2034")) throw error;
        }
    }
    return transactionalDb.$transaction(work, options);
}

export async function availableShares(tx: Tx, userId: string, ticker: string): Promise<Prisma.Decimal> {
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
export async function fillOrder(tx: Tx, order: OrderToFill, price: Prisma.Decimal): Promise<boolean> {
    const claimed = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "FILLED", executedPrice: price },
    });
    if (claimed.count === 0) return false;

    const { userId, ticker, side, quantity: qty } = order;
    const posKey = { userId_ticker: { userId, ticker } };
    const cost = qty.mul(price);
    const position = await tx.position.findUnique({ where: posKey });

    if (side === "BUY") {
        // Cash held at placement: limit orders hold at the limit, market orders (no limit) at the fill price.
        const refund = qty.mul(order.limitPrice?.valueOf() ?? price.valueOf()).minus(cost);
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
    } else {
        if (!position || position.quantity.lt(qty)) throw new OrderError(409, "Position missing for fill");

        const remaining = position.quantity.minus(qty);
        if (remaining.isZero()) await tx.position.delete({ where: posKey });
        else await tx.position.update({ where: posKey, data: { quantity: remaining } });

        await tx.account.update({ where: { userId }, data: { cashBalance: { increment: cost } } });
    }

    await tx.trade.create({
        data: { userId, ticker, type: side, quantity: qty, pricePerShare: price, totalAmount: cost },
    });
    return true;
}
