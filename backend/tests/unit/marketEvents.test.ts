import { requireValue } from '../helpers/requireValue';
import { EventEmitter } from 'node:events';
import type { Server, IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { attachMarketEvents } from '../../src/realtime/marketEvents';
import type { MarketStock } from '../../src/market/types';

interface MockClient extends EventEmitter {
  readyState: number;
  bufferedAmount: number;
  sendError: Error | undefined;
  sendThrow: boolean;
  send: jest.Mock<void, [message: string, callback?: ((error?: Error) => void) | undefined]>;
  ping: jest.Mock<void>;
  terminate: jest.Mock<void>;
}

const mockWssInstances: { clients: Set<MockClient>; handleUpgrade: jest.Mock }[] = [];

function latestMockServer() {
  return requireValue(mockWssInstances.at(-1), 'mock WebSocket server');
}

jest.mock('ws', () => {
  class MockWebSocket extends EventEmitter {
    static readonly OPEN = 1;
    static readonly CONNECTING = 0;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readyState = MockWebSocket.OPEN;
    bufferedAmount = 0;
    sendError: Error | undefined;
    sendThrow = false;
    owner: Set<MockWebSocket> | undefined;
    send = jest.fn((_message: string, callback?: (error?: Error) => void) => {
      if (this.sendThrow) throw new Error('send failed');
      if (this.sendError) callback?.(this.sendError);
      else callback?.();
    });
    ping = jest.fn();
    terminate = jest.fn(() => {
      if (this.readyState === MockWebSocket.CLOSED) return;
      this.readyState = MockWebSocket.CLOSED;
      this.owner?.delete(this);
      this.emit('close');
    });
  }

  class MockWebSocketServer {
    clients = new Set<MockWebSocket>();
    handleUpgrade = jest.fn((_request: IncomingMessage, _socket: Duplex, _head: Buffer, callback: (client: MockWebSocket) => void) => {
      const client = new MockWebSocket();
      client.owner = this.clients;
      this.clients.add(client);
      client.on('close', () => this.clients.delete(client));
      callback(client);
    });
    close = jest.fn();

    constructor() {
      mockWssInstances.push(this);
    }
  }

  return {
    WebSocket: MockWebSocket,
    WebSocketServer: MockWebSocketServer,
  };
});

jest.mock('../../src/market/service', () => ({
  marketService: {
    subscribe: jest.fn(() => jest.fn()),
    getCachedStocks: jest.fn(() => []),
  },
}));

describe('marketEvents executable coverage', () => {
  let httpServer: EventEmitter;
  let stop: () => void;
  let changed: (() => void) | undefined;
  let unsubscribe: jest.Mock;
  let stocks: MarketStock[];
  let getCachedStocks: jest.Mock<MarketStock[], []>;

  beforeEach(() => {
    jest.useFakeTimers();
    mockWssInstances.length = 0;
    const { MarketService } = jest.requireActual<typeof import('../../src/market/service')>('../../src/market/service');
    const apple = requireValue(new MarketService().getCachedStocks().find(stock => stock.ticker === 'AAPL'), 'AAPL snapshot');
    stocks = [{ ...apple, currentPrice: '100', status: 'ok' }];
    getCachedStocks = jest.fn(() => stocks);
    unsubscribe = jest.fn();
    httpServer = new EventEmitter();
    stop = attachMarketEvents(httpServer as unknown as Server, {
      getCachedStocks,
      subscribe: listener => { changed = listener; return unsubscribe; },
    });
  });

  afterEach(() => {
    stop();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  function upgrade(url = '/api/market/events', extraQuery = ''): { client: MockClient; socket: { destroy: jest.Mock } } {
    const socket = { destroy: jest.fn() };
    const request = { url: url + extraQuery } as unknown as IncomingMessage;
    httpServer.emit('upgrade', request, socket as unknown as Duplex, Buffer.alloc(0));
    const client = requireValue(latestMockServer().clients.values().next().value, 'upgraded WebSocket client');
    return { client, socket };
  }

  test('coalesces repeated cache changes into one queued snapshot update', () => {
    const { client } = upgrade();
    client.send.mockClear();
    changed?.();
    changed?.();

    jest.runOnlyPendingTimers();

    expect(client.send).toHaveBeenCalledTimes(1);
    const payload: unknown = JSON.parse(requireValue(client.send.mock.calls[0], 'snapshot send')[0]);
    expect(payload).toMatchObject({ type: 'market.snapshot', revision: 2, stocks });
  });

  test('ignores wrong upgrade paths and destroys stopped upgrades', () => {
    const socket = { destroy: jest.fn() };
    httpServer.emit('upgrade', { url: '/api/other/events' } as IncomingMessage, socket as unknown as Duplex, Buffer.alloc(0));
    expect(latestMockServer().handleUpgrade).not.toHaveBeenCalled();

    const stoppedUpgrade = requireValue(httpServer.listeners('upgrade')[0], 'upgrade listener');
    stop();
    stoppedUpgrade({ url: '/api/market/events?feed=1' } as IncomingMessage, socket as unknown as Duplex, Buffer.alloc(0));
    expect(socket.destroy).toHaveBeenCalledTimes(1);
  });

  test('sends an initial snapshot and handles query-string paths', () => {
    const { client } = upgrade('/api/market/events', '?symbol=AAPL');

    expect(client.send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(requireValue(client.send.mock.calls[0], 'initial snapshot send')[0])).toMatchObject({
      type: 'market.snapshot', revision: 0, stocks,
    });
  });

  test('heartbeat pings live clients and terminates clients that miss a pong', () => {
    const { client } = upgrade();
    jest.advanceTimersByTime(30_000);
    expect(client.ping).toHaveBeenCalledTimes(1);

    client.emit('pong');
    jest.advanceTimersByTime(30_000);
    expect(client.ping).toHaveBeenCalledTimes(2);
    expect(client.terminate).not.toHaveBeenCalled();

    jest.advanceTimersByTime(30_000);
    expect(client.terminate).toHaveBeenCalledTimes(1);
  });

  test('error clients terminate', () => {
    const { client } = upgrade();
    client.emit('error', new Error('socket error'));
    expect(client.terminate).toHaveBeenCalledTimes(1);

  });

  test('terminates a client when the send callback reports an error', () => {
    const { client } = upgrade();
    client.sendError = new Error('write failed');
    client.send.mockImplementation((_message: string, callback?: (error?: Error) => void) => callback?.(client.sendError));
    changed?.();
    jest.runOnlyPendingTimers();
    expect(client.terminate).toHaveBeenCalledTimes(1);
  });

  test('terminates a client when send throws synchronously', () => {
    const { client } = upgrade();
    client.sendThrow = true;
    changed?.();
    jest.runOnlyPendingTimers();
    expect(client.terminate).toHaveBeenCalledTimes(1);
  });

  test('terminates a slow client instead of sending or buffering an update', () => {
    const { client } = upgrade();
    client.bufferedAmount = 1024 * 1024 + 1;
    client.send.mockClear();
    changed?.();
    jest.runOnlyPendingTimers();
    expect(client.send).not.toHaveBeenCalled();
    expect(client.terminate).toHaveBeenCalledTimes(1);
  });
  test('does not serialize updates with no clients or after shutdown', () => {
    changed?.();
    jest.runOnlyPendingTimers();
    expect(getCachedStocks).not.toHaveBeenCalled();

    stop();
    getCachedStocks.mockClear();
    changed?.();
    jest.runOnlyPendingTimers();
    expect(getCachedStocks).not.toHaveBeenCalled();
  });

  test('skips sends for closed clients and ignores updates after stopped', () => {
    const { client } = upgrade();
    client.readyState = 3;
    client.send.mockClear();
    changed?.();
    jest.runOnlyPendingTimers();

    expect(client.send).not.toHaveBeenCalled();

    stop();
    getCachedStocks.mockClear();
    changed?.();
    jest.runOnlyPendingTimers();
    expect(getCachedStocks).not.toHaveBeenCalled();
  });

  test('missing upgrade URLs take the wrong-path branch', () => {
    httpServer.emit('upgrade', { url: undefined } as IncomingMessage, { destroy: jest.fn() } as unknown as Duplex, Buffer.alloc(0));
    expect(latestMockServer().handleUpgrade).not.toHaveBeenCalled();
  });

  test('close removes a client from heartbeat liveness tracking', () => {
    const { client } = upgrade();
    client.emit('close');
    jest.advanceTimersByTime(30_000);

    expect(client.terminate).not.toHaveBeenCalled();
  });

  test('uses the default market service when none is supplied', () => {
    const defaultServer = new EventEmitter();
    const stopDefault = attachMarketEvents(defaultServer as unknown as Server);
    const socket = { destroy: jest.fn() };

    defaultServer.emit('upgrade', { url: '/api/market/events' } as IncomingMessage, socket as unknown as Duplex, Buffer.alloc(0));

    expect(latestMockServer().handleUpgrade).toHaveBeenCalledTimes(1);
    stopDefault();
  });
  test('shutdown clears a pending update and closes idempotently', () => {
    const { client } = upgrade();
    changed?.();
    stop();
    stop();

    jest.runOnlyPendingTimers();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(httpServer.listenerCount('upgrade')).toBe(0);
    expect(client.terminate).toHaveBeenCalled();
  });
});

