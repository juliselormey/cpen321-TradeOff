import { EventEmitter } from 'node:events';
import type { Server } from 'node:http';
import { attachMarketEvents } from '../../src/realtime/marketEvents';

jest.mock('ws', () => {
  class FakeWebSocket {
    static OPEN = 1;
    static last: FakeWebSocket;
    readyState = 1;
    bufferedAmount = 0;
    handlers: Record<string, (...args: never[]) => void> = {};
    send = jest.fn((_message: string, callback?: (error?: Error) => void) => callback?.());
    terminate = jest.fn(() => { this.readyState = 3; });
    ping = jest.fn();
    on(event: string, handler: (...args: never[]) => void) { this.handlers[event] = handler; return this; }
    constructor() { FakeWebSocket.last = this; }
  }
  class FakeWebSocketServer {
    static last: FakeWebSocketServer;
    clients = new Set<FakeWebSocket>();
    close = jest.fn();
    constructor() { FakeWebSocketServer.last = this; }
    handleUpgrade(_request: unknown, _socket: unknown, _head: unknown, callback: (client: FakeWebSocket) => void) {
      const client = new FakeWebSocket();
      this.clients.add(client);
      callback(client);
    }
  }
  return { WebSocket: FakeWebSocket, WebSocketServer: FakeWebSocketServer };
});

const wsMock = jest.requireMock('ws') as {
  WebSocket: { last: { readyState: number; bufferedAmount: number; handlers: Record<string, (...args: never[]) => void>;
    send: jest.Mock; terminate: jest.Mock; ping: jest.Mock } };
  WebSocketServer: { last: { clients: Set<unknown>; close: jest.Mock } };
};

function setup() {
  const server = new EventEmitter() as Server;
  let changed: (() => void) | undefined;
  const unsubscribe = jest.fn();
  const stop = attachMarketEvents(server, {
    getCachedStocks: () => [{ ticker: 'AAPL' }] as never,
    subscribe: listener => { changed = listener; return unsubscribe; },
  });
  const upgrade = (url: string, socket = { destroy: jest.fn() }) => {
    server.emit('upgrade', { url } as never, socket as never, Buffer.alloc(0));
    return socket;
  };
  return { server, stop, unsubscribe, update: () => changed?.(), upgrade };
}

const flushImmediate = () => new Promise<void>(resolve => setImmediate(resolve));

describe('Mocked API: market WebSocket error and lifecycle paths', () => {
  it('handles closed and backlogged clients while broadcasting cache changes', async () => {
    const f = setup();
    f.upgrade('/api/market/events');
    const client = wsMock.WebSocket.last;
    client.send.mockClear();

    client.readyState = 0;
    f.update();
    await flushImmediate();
    expect(client.send).not.toHaveBeenCalled();

    client.readyState = 1;
    client.bufferedAmount = 1024 * 1024 + 1;
    f.update();
    await flushImmediate();
    expect(client.terminate).toHaveBeenCalledTimes(1);
    f.stop();
  });

  it('terminates a socket when sending throws or reports a send error', async () => {
    const f = setup();
    f.upgrade('/api/market/events');
    const client = wsMock.WebSocket.last;
    client.send.mockImplementationOnce(() => { throw new Error('socket write failed'); });
    f.update();
    await flushImmediate();
    expect(client.terminate).toHaveBeenCalledTimes(1);

    client.readyState = 1;
    client.bufferedAmount = 0;
    client.send.mockImplementationOnce((_message: string, callback?: (error?: Error) => void) => callback?.(new Error('send failed')));
    f.update();
    await flushImmediate();
    expect(client.terminate).toHaveBeenCalledTimes(2);
    f.stop();
  });

  it('handles heartbeat pong and timeout, unrelated upgrades, and shutdown while a broadcast is pending', async () => {
    const originalSetInterval = global.setInterval;
    let heartbeat: (() => void) | undefined;
    jest.spyOn(global, 'setInterval').mockImplementation(((callback: TimerHandler, delay?: number, ...args: unknown[]) => {
      if (delay === 30_000 && typeof callback === 'function') heartbeat = callback as () => void;
      return originalSetInterval(callback, delay, ...args);
    }) as typeof setInterval);
    const f = setup();
    const unrelated = f.upgrade('/elsewhere');
    expect(unrelated.destroy).not.toHaveBeenCalled();
    f.upgrade('/api/market/events?source=test');
    const client = wsMock.WebSocket.last;

    heartbeat?.();
    expect(client.ping).toHaveBeenCalledTimes(1);
    client.handlers.pong?.();
    heartbeat?.();
    expect(client.ping).toHaveBeenCalledTimes(2);
    heartbeat?.();
    expect(client.terminate).toHaveBeenCalledTimes(1);
    client.handlers.error?.();
    client.handlers.close?.();

    f.update();
    const upgradeHandler = f.server.listeners('upgrade')[0] as (request: unknown, socket: unknown, head: Buffer) => void;
    f.stop();
    await flushImmediate();
    f.update();
    expect(f.unsubscribe).toHaveBeenCalledTimes(1);
    expect(wsMock.WebSocketServer.last.close).toHaveBeenCalledTimes(1);

    const rejectedSocket = { destroy: jest.fn() };
    upgradeHandler({ url: '/api/market/events' }, rejectedSocket, Buffer.alloc(0));
    expect(rejectedSocket.destroy).toHaveBeenCalledTimes(1);
  });

  it('uses the default market service when one is not injected', () => {
    const server = new EventEmitter() as Server;
    const stop = attachMarketEvents(server);
    expect(server.listenerCount('upgrade')).toBe(1);
    stop();
  });
});
