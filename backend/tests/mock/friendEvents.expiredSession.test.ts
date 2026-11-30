import { EventEmitter } from 'node:events';
import type { IncomingMessage, Server } from 'node:http';
import { PassThrough } from 'node:stream';
import { attachFriendEvents } from '../../src/realtime/friendEvents';
import { authenticateBearer } from '../../src/middleware/auth';

jest.mock('../../src/middleware/auth', () => ({
  ...jest.requireActual<typeof import('../../src/middleware/auth')>('../../src/middleware/auth'),
  authenticateBearer: jest.fn(),
}));

it('rejects a session that expires between authentication and WebSocket upgrade', async () => {
  const server = new EventEmitter() as Server;
  const stop = attachFriendEvents(server);
  const socket = new PassThrough();
  const end = jest.spyOn(socket, 'end');
  const request = {
    url: '/api/friends/events',
    headers: { authorization: 'Bearer token' },
  } as IncomingMessage;

  jest.mocked(authenticateBearer).mockResolvedValue({ userId: 'user-1', expiresAt: 0 });

  try {
    server.emit('upgrade', request, socket, Buffer.alloc(0));
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(end).toHaveBeenCalledWith(expect.stringContaining('HTTP/1.1 401 Rejected'));
  } finally {
    stop();
    socket.destroy();
  }
});

it('ignores an authentication result when the upgrade socket closed while auth was pending', async () => {
  const server = new EventEmitter() as Server;
  const stop = attachFriendEvents(server);
  const socket = new PassThrough();
  const end = jest.spyOn(socket, 'end');
  let resolveAuthentication!: (session: { userId: string; expiresAt?: number }) => void;
  jest.mocked(authenticateBearer).mockReturnValue(new Promise(resolve => { resolveAuthentication = resolve; }));

  try {
    server.emit('upgrade', {
      url: '/api/friends/events', headers: { authorization: 'Bearer token' },
    } as IncomingMessage, socket, Buffer.alloc(0));
    socket.destroy();
    resolveAuthentication({ userId: 'user-1' });
    await new Promise<void>(resolve => setImmediate(resolve));

    expect(end).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});

it('does not write an authentication rejection to a socket that already closed', async () => {
  const server = new EventEmitter() as Server;
  const stop = attachFriendEvents(server);
  const socket = new PassThrough();
  const end = jest.spyOn(socket, 'end');
  let rejectAuthentication!: (error: Error) => void;
  jest.mocked(authenticateBearer).mockReturnValue(new Promise((_resolve, reject) => {
    rejectAuthentication = reject;
  }));

  try {
    server.emit('upgrade', {
      url: '/api/friends/events', headers: { authorization: 'Bearer token' },
    } as IncomingMessage, socket, Buffer.alloc(0));
    socket.destroy();
    rejectAuthentication(new Error('authentication unavailable'));
    await new Promise<void>(resolve => setImmediate(resolve));

    expect(end).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});
