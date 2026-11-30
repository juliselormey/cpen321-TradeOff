"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startMarketRefresh = startMarketRefresh;
const catalog_1 = require("./catalog");
const service_1 = require("./service");
/** One loop per dataset, shared by every client. Never overlaps slow requests. */
function startMarketRefresh(service = service_1.marketService) {
    let stopped = false;
    const timers = new Set();
    const reportLoopFailure = (error) => { console.error('Market refresh loop failed', error); };
    const loop = async (refresh, interval) => {
        try {
            await refresh();
        }
        catch (error) {
            console.error('Market refresh failed', error);
        }
        if (stopped)
            return;
        const timer = setTimeout(() => {
            timers.delete(timer);
            loop(refresh, interval).catch(reportLoopFailure);
        }, interval);
        timer.unref();
        timers.add(timer);
    };
    loop(() => service.refreshQuotes(), catalog_1.REFRESH_INTERVAL_MS).catch(reportLoopFailure);
    loop(() => service.refreshHistories(), catalog_1.HISTORY_TTL_MS).catch(reportLoopFailure);
    return () => {
        stopped = true;
        for (const timer of timers)
            clearTimeout(timer);
        timers.clear();
    };
}
