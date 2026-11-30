"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attachMarketEvents = attachMarketEvents;
const ws_1 = require("ws");
const service_1 = require("../market/service");
/** Public market data only. Favorites and account data never enter this stream. */
function attachMarketEvents(server, service = service_1.marketService) {
    const sockets = new ws_1.WebSocketServer({ noServer: true, maxPayload: 1024 });
    const alive = new Set();
    let revision = 0;
    let stopped = false;
    let pending;
    const snapshot = () => JSON.stringify({
        type: 'market.snapshot', revision, checkedAt: new Date().toISOString(),
        stocks: service.getCachedStocks(),
    });
    const send = (client, message) => {
        if (client.readyState !== ws_1.WebSocket.OPEN)
            return;
        // Drop slow clients instead of queuing unlimited full snapshots.
        if (client.bufferedAmount > 1024 * 1024) {
            client.terminate();
            return;
        }
        try {
            client.send(message, error => { if (error)
                client.terminate(); });
        }
        catch {
            client.terminate();
        }
    };
    const unsubscribe = service.subscribe(() => {
        if (stopped)
            return;
        revision++;
        if (pending)
            return;
        pending = setImmediate(() => {
            pending = undefined;
            if (!sockets.clients.size)
                return;
            const message = snapshot();
            for (const client of sockets.clients)
                send(client, message);
        });
    });
    const heartbeat = setInterval(() => {
        for (const client of sockets.clients) {
            if (!alive.delete(client)) {
                client.terminate();
                continue;
            }
            client.ping();
        }
    }, 30_000);
    heartbeat.unref();
    const onUpgrade = (request, socket, head) => {
        if (request.url?.split('?')[0] !== '/api/market/events')
            return;
        if (stopped) {
            socket.destroy();
            return;
        }
        sockets.handleUpgrade(request, socket, head, client => {
            alive.add(client);
            client.on('pong', () => alive.add(client));
            client.on('error', () => { client.terminate(); });
            client.on('close', () => alive.delete(client));
            send(client, snapshot());
        });
    };
    server.on('upgrade', onUpgrade);
    return () => {
        if (stopped)
            return;
        stopped = true;
        unsubscribe();
        clearInterval(heartbeat);
        if (pending)
            clearImmediate(pending);
        server.off('upgrade', onUpgrade);
        for (const client of sockets.clients)
            client.terminate();
        sockets.close();
    };
}
