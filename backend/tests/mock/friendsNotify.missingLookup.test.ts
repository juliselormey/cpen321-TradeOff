import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { db } from '../../src/prisma/db';
import { notifyUser } from '../../src/firebase/notifier';

jest.mock('../../src/prisma/db', () => ({
  db: {
    user: { findUnique: jest.fn() },
    friendship: { findFirst: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
  },
}));
jest.mock('../../src/firebase/notifier', () => ({ notifyUser: jest.fn() }));

const app = createApp();
const secret = 'friends-notify-missing-lookup-secret';

it('keeps acceptance successful when the optional notification lookup is not available', async () => {
  process.env.JWT_SECRET = secret;
  (db.friendship as unknown as { findUnique?: unknown }).findUnique = undefined;
  jest.mocked(db.user.findUnique).mockResolvedValue({ id: 'recipient', isBanned: false } as never);
  jest.mocked(db.friendship.findFirst).mockResolvedValue({
    senderId: 'sender',
    recipientId: 'recipient',
  } as never);
  jest.mocked(db.friendship.updateMany).mockResolvedValue({ count: 1 } as never);

  const token = jwt.sign({ sub: 'recipient' }, secret);
  const response = await request(app).post('/api/friends/requests/request-id/accept')
    .set('Authorization', `Bearer ${token}`);

  expect(response.status).toBe(204);
  (db.friendship as unknown as { findUnique?: unknown }).findUnique = jest.fn();
});

it('logs a rejected friend request notification after responding', async () => {
  process.env.JWT_SECRET = secret;
  jest.mocked(db.user.findUnique).mockImplementation(async args =>
    (args as { where: { id?: string } }).where.id
      ? { id: 'sender', isBanned: false } as never
      : { id: 'recipient', isBanned: false } as never);
  jest.mocked(db.friendship.create).mockResolvedValue({
    id: 'new-request', senderId: 'sender', recipientId: 'recipient',
    sender: { displayName: 'Sender' }, recipient: { displayName: 'Recipient' },
  } as never);
  jest.mocked(notifyUser).mockRejectedValue(new Error('push unavailable'));
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

  const token = jwt.sign({ sub: 'sender' }, secret);
  const response = await request(app).post('/api/friends/requests')
    .set('Authorization', `Bearer ${token}`).send({ username: 'recipient' });
  await new Promise(resolve => setImmediate(resolve));

  expect(response.status).toBe(201);
  expect(error).toHaveBeenCalledWith('Friend request notification failed', expect.any(Error));
  error.mockRestore();
});

it('routes an acceptance notification logging failure to its async fallback', async () => {
  process.env.JWT_SECRET = secret;
  jest.mocked(db.user.findUnique).mockResolvedValue({ id: 'recipient', isBanned: false } as never);
  jest.mocked(db.friendship.findFirst).mockResolvedValue({ senderId: 'sender', recipientId: 'recipient' } as never);
  jest.mocked(db.friendship.updateMany).mockResolvedValue({ count: 1 } as never);
  jest.mocked(db.friendship.findUnique).mockResolvedValue({
    senderId: 'sender', recipient: { displayName: 'Recipient' },
  } as never);
  jest.mocked(notifyUser).mockRejectedValue(new Error('push unavailable'));
  const error = jest.spyOn(console, 'error').mockImplementationOnce(() => { throw new Error('logger failed'); });

  const token = jwt.sign({ sub: 'recipient' }, secret);
  const response = await request(app).post('/api/friends/requests/request-id/accept')
    .set('Authorization', `Bearer ${token}`);
  await new Promise(resolve => setImmediate(resolve));

  expect(response.status).toBe(204);
  expect(error).toHaveBeenCalledWith('Friend acceptance notification failed', expect.any(Error));
  error.mockRestore();
});
