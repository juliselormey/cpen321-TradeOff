import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { db } from '../../src/prisma/db';
import { OrderError } from '../../src/trading/settlement';
import * as trading from '../../src/trading/service';

jest.mock('../../src/prisma/db', () => jest.requireActual<typeof import('../helpers/mockDb')>('../helpers/mockDb').mockDbModule());
jest.mock('../../src/trading/service', () => ({
  getPosition: jest.fn(),
  getPendingOrders: jest.fn(),
  cancelOrder: jest.fn(),
  placeOrder: jest.fn(),
}));

const app = createApp();
const secret = 'trade-route-coverage-secret';
const auth = () => `Bearer ${jwt.sign({ sub: 'user-1' }, secret)}`;

beforeEach(() => {
  jest.resetAllMocks();
  process.env.JWT_SECRET = secret;
  jest.mocked(db.user.findUnique).mockResolvedValue({ id: 'user-1', isBanned: false } as never);
});

it('maps order, conflict, and unexpected errors to their route responses', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    jest.mocked(trading.getPosition).mockRejectedValue(new OrderError(404, 'position missing'));
    const orderError = await request(app).get('/api/trades/position/AAPL').set('Authorization', auth());
    expect(orderError.status).toBe(404);
    expect(orderError.body.error).toBe('position missing');

    jest.mocked(trading.placeOrder).mockRejectedValue({ code: 'P2034' });
    const conflict = await request(app).post('/api/trades/execute/market')
      .set('Authorization', auth()).send({ ticker: 'AAPL', side: 'buy', quantity: 1 });
    expect(conflict.status).toBe(503);
    expect(conflict.body.error).toBe('The server is busy. Please try again.');

    jest.mocked(trading.getPendingOrders).mockRejectedValue(new Error('database unavailable'));
    const unexpected = await request(app).get('/api/trades/orders/pending').set('Authorization', auth());
    expect(unexpected.status).toBe(500);
    expect(unexpected.body.error).toBe('Failed to fetch pending orders');
  } finally {
    log.mockRestore();
  }
});
