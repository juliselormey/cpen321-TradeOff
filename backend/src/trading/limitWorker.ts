import { Prisma } from "../generated/prisma/client";
import { db } from "../prisma/db";
import { fillOrder, getServerPrice, type OrderToFill } from "./settlement";
import { notifyUser } from "../firebase/notifier";

let running = false;

function crosses(order: OrderToFill, price: Prisma.Decimal): boolean {
    const limit = order.limitPrice?.valueOf();
    return limit !== undefined && (order.side === "BUY" ? price.lte(limit) : price.gte(limit));
}

export async function processPendingLimitOrders() {
    if (running) return { processedCount: 0, filledCount: 0 }; // don't overlap runs
    running = true;
    try {
        const pending: OrderToFill[] = await db.order.findMany({ where: { status: "PENDING", type: "LIMIT" } });

        const byTicker = new Map<string, OrderToFill[]>();
        for (const order of pending) {
            const group = byTicker.get(order.ticker) ?? [];
            group.push(order);
            byTicker.set(order.ticker, group);
        }

        let filledCount = 0;
        for (const [ticker, orders] of byTicker) {
            let price: Prisma.Decimal;
            try {
                price = await getServerPrice(ticker);
            } catch {
                continue;
            }

            for (const order of orders) {
                if (!crosses(order, price)) continue;
                try {
                    const filled = await db.$transaction((tx) => fillOrder(tx, order, price), {
                        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                    });
                    if (filled) {
                        filledCount++;
                        notifyUser(
                            order.userId,
                            "Limit order filled",
                            `Your ${order.side.toLowerCase()} order for ${order.ticker} has been filled.`,
                        ).catch((error: unknown) => { console.error("Limit order notification failed", error); });
                    }
                } catch (err) {
                    console.error(`Fill failed for order ${order.id}`, err); // next tick retries
                }
            }
        }
        return { processedCount: pending.length, filledCount };
    } catch (err) {
        console.error("Error processing pending limit orders:", err);
        return { processedCount: 0, filledCount: 0 };
    } finally {
        running = false;
    }
}

let workerInterval: ReturnType<typeof setInterval> | null = null;

export function startLimitOrderWorker(intervalMs = 10000): void {
    if (workerInterval) return;
    workerInterval = setInterval(() => {
        processPendingLimitOrders().catch((error: unknown) => { console.error("Limit order worker failed", error); });
    }, intervalMs);
}

export function stopLimitOrderWorker(): void {
    if (workerInterval) {
        clearInterval(workerInterval);
        workerInterval = null;
    }
}
