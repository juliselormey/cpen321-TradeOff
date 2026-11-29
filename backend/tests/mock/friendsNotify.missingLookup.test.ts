import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { db } from '../../src/prisma/db';

jest.mock('../../src/prisma/db', () => ({
  db: {
    user: { findUnique: jest.fn() },
    friendship: { findFirst: jest.fn(), updateMany: jest.fn() },
  },
}));

const app = createApp();
const secret = 'friends-notify-missing-lookup-secret';

it('keeps acceptance successful when the optional notification lookup is not available', async () => {
  process.env.JWT_SECRET = secret;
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
});
