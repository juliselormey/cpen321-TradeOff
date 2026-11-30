import { requireValue } from '../helpers/requireValue';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import jwt from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import { db } from '../../src/prisma/db';
import * as authMiddleware from '../../src/middleware/auth';
import { attachFriendEvents, publishFriendsChanged } from '../../src/realtime/friendEvents';

// Mocked: slow or broken clients, dead connections, expiring sessions, and an unavailable user lookup.
// The normal connect / notify / reconnect flow runs against MySQL in unmocked/friendEvents.test.ts.
jest.mock('../../src/prisma/db', () => jest.requireActual<typeof import('../helpers/mockDb')>('../helpers/mockDb').mockDbModule());

const SECRET = 'friend-events-failures-secret';
const m = (f: unknown) => f as jest.Mock;
const token = (sub = 'u1', options: jwt.SignOptions = { expiresIn: '1h' }) => jwt.sign({ sub }, SECRET, options);
const READY = { type: 'friends.ready' };
const CHANGED = { type: 'friends.changed' };

let server: http.Server | undefined;
let stop: (() => void) | undefined;
let url = '';
let clients: WebSocket[] = [];
let spies: jest.SpyInstance[] = [];
const spy = <T extends jest.SpyInstance>(s: T): T => { spies.push(s); return s; };

async function start(): Promise<void> {
  const httpServer = http.createServer((_req, res) => { res.statusCode = 404; res.end(); });
  server = httpServer;
  try {
    stop = attachFriendEvents(httpServer);
    await new Promise<void>((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(0, '127.0.0.1', () => {
        httpServer.off('error', reject);
        resolve();
      });
    });
    const address = httpServer.address();
    if (!address || typeof address === 'string') throw new Error('HTTP server has no TCP address');
    url = `ws://127.0.0.1:${address.port}/api/friends/events`;
  } catch (error) {
    throw new Error('Could not start friend-events test server', { cause: error });
  }
}
const until = async (check: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 500; i++) { if (await check()) return; await new Promise((resolve) => setImmediate(resolve)); }
  throw new Error('condition never became true');
};
const nextMessage = (s: WebSocket) => new Promise<unknown>((resolve) => s.once('message', (d) => { resolve(JSON.parse(String(d))); }));
const closed = (s: WebSocket) => new Promise<number>((resolve) => s.once('close', (code) => { resolve(code); }));
const roundTrip = (s: WebSocket) => new Promise<void>((resolve) => { s.once('pong', () => { resolve(); }); s.ping(); });
async function connect(t = token()): Promise<WebSocket> {
  const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${t}` } });
  clients.push(socket);
  expect(await new Promise((resolve, reject) => { socket.once('error', reject); socket.once('message', (d) => { resolve(JSON.parse(String(d))); }); })).toEqual(READY);
  return socket;
}
const rejectedStatus = () => new Promise<number | undefined>((resolve) => {
  const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${token()}` } });
  clients.push(socket);
  socket.on('error', () => undefined);
  socket.once('unexpected-response', (_req, res) => { res.resume(); resolve(res.statusCode); socket.terminate(); });
});
const patchSend = (failure: 'callback' | 'throw') => {
  const send = spy(jest.spyOn(WebSocket.prototype, 'send'));
  const originalSend = send.getMockImplementation();
  if (!originalSend) throw new Error('WebSocket send spy has no implementation');
  return send.mockImplementation(function (this: WebSocket, ...args: unknown[]) {
    const callback = args[1];
    if (typeof callback !== 'function') {
      // The ready message passes through using the original receiver.
      (originalSend as (...a: unknown[]) => void).call(this, args[0]);
      return;
    }
    if (failure === 'throw') throw new Error('send exploded');
    (callback as (e?: Error) => void)(new Error('send failed'));
  } as never);
};

beforeEach(() => {
  jest.resetAllMocks();
  process.env.JWT_SECRET = SECRET;
  m(db.user.findUnique).mockResolvedValue({ id: 'u1', isBanned: false });
});
afterEach(async () => {
  jest.useRealTimers();
  for (const s of spies) s.mockRestore();
  spies = [];
  for (const c of clients) c.terminate();
  clients = [];
  try { stop?.(); } catch { /* already stopped by the test */ }
  server?.closeAllConnections();
  await new Promise<void>((resolve) => {
    if (server) server.close(() => { resolve(); });
    else resolve();
  });
  server = undefined; stop = undefined;
});

describe('Mocked: publishing to bad connections', () => {
  it('FEF-1 a client that stops reading (buffer over the limit) is dropped instead of queueing forever', async () => {
    await start();
    const c = await connect();
    const gone = closed(c);
    spy(jest.spyOn(WebSocket.prototype, 'bufferedAmount', 'get')).mockReturnValue(1_000_000);
    publishFriendsChanged(['u1']);
    await gone;
  });
  it('FEF-2 sockets that are no longer open are skipped', async () => {
    await start();
    await connect();
    const send = spy(jest.spyOn(WebSocket.prototype, 'send'));
    send.mockClear();
    const state = spy(jest.spyOn(WebSocket.prototype, 'readyState', 'get')).mockReturnValue(WebSocket.CLOSING);
    publishFriendsChanged(['u1']);
    expect(send).not.toHaveBeenCalled();
    state.mockRestore();
  });
  it('FEF-3 a failed send drops that connection', async () => {
    await start();
    const c = await connect();
    const gone = closed(c);
    patchSend('callback');
    publishFriendsChanged(['u1']);
    await gone;
  });
  it('FEF-4 a send that throws drops that connection without throwing to the caller', async () => {
    await start();
    const c = await connect();
    const gone = closed(c);
    patchSend('throw');
    expect(() => { publishFriendsChanged(['u1']); }).not.toThrow();
    await gone;
  });
});

describe('Mocked: connection lifetime', () => {
  const fakeTimers = () => jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });

  it('FEF-5 the heartbeat pings clients, keeps the ones that answer, and drops the ones that do not', async () => {
    fakeTimers();
    await start();
    const live = await connect();
    const dead = await connect();
    (dead as unknown as { pong: () => void }).pong = () => undefined; // this client never answers pings
    const gotPing = new Promise((resolve) => live.once('ping', resolve));
    jest.advanceTimersByTime(30_000);
    await gotPing;
    await roundTrip(live); // by now the server has processed live's pong
    const deadClosed = closed(dead);
    jest.advanceTimersByTime(30_000);
    await deadClosed;
    expect(live.readyState).toBe(WebSocket.OPEN);
    const message = nextMessage(live);
    publishFriendsChanged(['u1']);
    expect(await message).toEqual(CHANGED);
  });

  it('FEF-6 a connection is closed with 1008 when its token expires', async () => {
    fakeTimers();
    await start();
    const c = await connect(token('u1', { expiresIn: 5 }));
    const code = closed(c);
    jest.advanceTimersByTime(4_000);
    expect(c.readyState).toBe(WebSocket.OPEN);
    jest.advanceTimersByTime(1_000);
    expect(await code).toBe(1008);
  });

  it('FEF-7 a session that expires while the handshake is being authorised is refused with 401', async () => {
    await start();
    spy(jest.spyOn(authMiddleware, 'authenticateBearer')).mockResolvedValue({ userId: 'u1', expiresAt: Date.now() - 1 });
    expect(await rejectedStatus()).toBe(401);
  });

  it('FEF-8 an unavailable user lookup is a 503, not a 401', async () => {
    await start();
    m(db.user.findUnique).mockRejectedValue(new Error('db down'));
    expect(await rejectedStatus()).toBe(503);
  });
});

describe('Mocked: handshake edge cases', () => {
  it('reports a server listen failure instead of leaving startup pending', async () => {
    spy(jest.spyOn(http.Server.prototype, 'listen')).mockImplementation(function (this: http.Server) {
      this.emit('error', new Error('listen failed'));
      return this;
    });
    await expect(start()).rejects.toMatchObject({
      message: 'Could not start friend-events test server',
      cause: expect.objectContaining({ message: 'listen failed' }),
    });
  });

  it('FEF-9 upgrade requests for other URLs are left alone', async () => {
    await start();
    const on = jest.fn();
    const socket = { destroyed: false, on } as unknown as Duplex;
    requireValue(server, 'HTTP server').emit('upgrade', { url: '/somewhere-else', headers: {} }, socket, Buffer.alloc(0));
    expect(on).not.toHaveBeenCalled();
    expect(m(db.user.findUnique)).not.toHaveBeenCalled();
  });

  it('FEF-10 an upgrade request with no URL is ignored', async () => {
    await start();
    expect(() => requireValue(server, 'HTTP server').emit('upgrade', { headers: {} }, { on: jest.fn() }, Buffer.alloc(0))).not.toThrow();
    expect(m(db.user.findUnique)).not.toHaveBeenCalled();
  });

  it('FEF-11 shutting down while a handshake is being authorised destroys that connection', async () => {
    await start();
    let release: (user: unknown) => void = () => undefined;
    m(db.user.findUnique).mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${token()}` } });
    clients.push(socket);
    const failed = new Promise<Error>((resolve) => socket.once('error', resolve));
    await until(() => m(db.user.findUnique).mock.calls.length > 0);
    requireValue(stop, 'server shutdown callback')();
    release({ id: 'u1', isBanned: false });
    expect((await failed).message).toBeTruthy();
  });

  it.each(['authorised', 'rejected'] as const)('FEF-12 a client that leaves while its handshake is pending is ignored when it is %s', async (outcome) => {
    await start();
    let settle: (user: unknown) => void = () => undefined;
    let fail: (error: Error) => void = () => undefined;
    m(db.user.findUnique).mockReturnValue(new Promise((resolve, reject) => { settle = resolve; fail = reject; }));
    const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${token()}` } });
    clients.push(socket);
    socket.on('error', () => undefined);
    await until(() => m(db.user.findUnique).mock.calls.length > 0);
    const socketClosed = closed(socket);
    socket.terminate();
    await socketClosed;
    if (outcome === 'authorised') settle({ id: 'u1', isBanned: false }); else fail(new Error('db down'));
    for (let i = 0; i < 10; i++) await new Promise((resolve) => setImmediate(resolve));
    expect(() => { publishFriendsChanged(['u1']); }).not.toThrow();
  });

  it('FEF-13 a socket error during the handshake is swallowed and the connection still completes', async () => {
    await start();
    let raw: Duplex | undefined;
    requireValue(server, 'HTTP server').prependListener('upgrade', (_req, socket) => { raw = socket; });
    let release: (user: unknown) => void = () => undefined;
    m(db.user.findUnique).mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const socket = new WebSocket(url, { headers: { Authorization: `Bearer ${token()}` } });
    clients.push(socket);
    const ready = new Promise((resolve, reject) => { socket.once('error', reject); socket.once('message', (d) => { resolve(JSON.parse(String(d))); }); });
    await until(() => raw !== undefined && m(db.user.findUnique).mock.calls.length > 0);
    expect(() => requireValue(raw, 'upgrade socket').emit('error', new Error('ECONNRESET'))).not.toThrow();
    release({ id: 'u1', isBanned: false });
    expect(await ready).toEqual(READY);
  });

  it('FEF-14 an error on an accepted WebSocket terminates that client', async () => {
    await start();
    let accepted: WebSocket | undefined;
    const upgrade = spy(jest.spyOn(WebSocketServer.prototype, 'handleUpgrade'));
    const original = upgrade.getMockImplementation();
    if (!original) throw new Error('WebSocket upgrade spy has no implementation');
    upgrade.mockImplementation(function (
      this: WebSocketServer, req, socket, head, callback,
    ) {
      original.call(this, req, socket, head, client => {
        accepted = client;
        callback(client, head);
      });
    });

    await connect();
    await until(() => accepted !== undefined);
    const client = requireValue(accepted, 'accepted WebSocket');
    const closed = new Promise<void>(resolve => client.once('close', () => { resolve(); }));
    client.emit('error', new Error('socket failed'));
    await closed;
    expect(client.readyState).toBe(WebSocket.CLOSED);
  });
});
