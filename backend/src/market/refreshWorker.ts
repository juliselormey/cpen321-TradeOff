import { HISTORY_TTL_MS, REFRESH_INTERVAL_MS } from './catalog';
import { marketService, MarketService } from './service';

/** One loop per dataset, shared by every client. Never overlaps slow requests. */
export function startMarketRefresh(service: MarketService = marketService): () => void {
  let stopped = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const reportLoopFailure = (error: unknown): void => { console.error('Market refresh loop failed', error); };
  const loop = async (refresh: () => Promise<void>, interval: number): Promise<void> => {
    try { await refresh(); }
    catch (error: unknown) { console.error('Market refresh failed', error); }
    if (stopped) return;
    const timer = setTimeout(() => {
      timers.delete(timer);
      loop(refresh, interval).catch(reportLoopFailure);
    }, interval);
    timer.unref();
    timers.add(timer);
  };
  loop(() => service.refreshQuotes(), REFRESH_INTERVAL_MS).catch(reportLoopFailure);
  loop(() => service.refreshHistories(), HISTORY_TTL_MS).catch(reportLoopFailure);
  return () => {
    stopped = true;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  };
}
