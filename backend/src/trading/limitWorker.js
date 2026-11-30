"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processPendingLimitOrders = processPendingLimitOrders;
exports.startLimitOrderWorker = startLimitOrderWorker;
exports.stopLimitOrderWorker = stopLimitOrderWorker;
const client_1 = require("../generated/prisma/client");
const db_1 = require("../prisma/db");
const settlement_1 = require("./settlement");
const notifier_1 = require("../firebase/notifier");
let running = false;
const crosses = (order, price) => order.limitPrice != null && (order.side === "BUY" ? price.lte(order.limitPrice) : price.gte(order.limitPrice));
async function processPendingLimitOrders() {
    if (running)
        return { processedCount: 0, filledCount: 0 }; // don't overlap runs
    running = true;
    try {
        const pending = await db_1.db.order.findMany({ where: { status: "PENDING", type: "LIMIT" } });
        const byTicker = new Map();
        for (const order of pending) {
            const group = byTicker.get(order.ticker) ?? [];
            group.push(order);
            byTicker.set(order.ticker, group);
        }
        let filledCount = 0;
        for (const [ticker, orders] of byTicker) {
            let price;
            try {
                price = await (0, settlement_1.getServerPrice)(ticker);
            }
            catch {
                continue;
            }
            for (const order of orders) {
                if (!crosses(order, price))
                    continue;
                try {
                    const filled = await db_1.db.$transaction((tx) => (0, settlement_1.fillOrder)(tx, order, price), {
                        isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable,
                    });
                    if (filled) {
                        filledCount++;
                        (0, notifier_1.notifyUser)(order.userId, "Limit order filled", `Your ${order.side.toLowerCase()} order for ${order.ticker} has been filled.`).catch((error) => { console.error("Limit order notification failed", error); });
                    }
                }
                catch (err) {
                    console.error(`Fill failed for order ${order.id}`, err); // next tick retries
                }
            }
        }
        return { processedCount: pending.length, filledCount };
    }
    catch (err) {
        console.error("Error processing pending limit orders:", err);
        return { processedCount: 0, filledCount: 0 };
    }
    finally {
        running = false;
    }
}
let workerInterval = null;
function startLimitOrderWorker(intervalMs = 10000) {
    if (workerInterval)
        return;
    workerInterval = setInterval(() => {
        processPendingLimitOrders().catch((error) => { console.error("Limit order worker failed", error); });
    }, intervalMs);
}
function stopLimitOrderWorker() {
    if (workerInterval) {
        clearInterval(workerInterval);
        workerInterval = null;
    }
}
