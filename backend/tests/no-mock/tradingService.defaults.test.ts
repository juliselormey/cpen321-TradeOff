import { Prisma } from '../../src/generated/prisma/client';
import { getPendingOrders, getPosition } from '../../src/trading/service';
import { createUser, db, resetDb } from '../helpers/fixtures';

let userId: string;

beforeEach(async () => {
  await resetDb();
  userId = await createUser();
});

afterAll(async () => {
  await db.$disconnect();
});

it('uses the starting balance and empty-position defaults when the account and position are absent', async () => {
  await db.account.delete({ where: { userId } });

  await expect(getPosition(userId, 'AAPL')).resolves.toEqual({
    cashBalance: 10_000,
    ownedQuantity: 0,
    averageCost: 0,
    availableQuantity: 0,
  });
});

it('serializes a pending order with a null limit price and zero reserved cash', async () => {
  await db.order.create({
    data: {
      userId,
      ticker: 'AAPL',
      side: 'BUY',
      type: 'LIMIT',
      status: 'PENDING',
      quantity: new Prisma.Decimal(1),
      limitPrice: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  });

  await expect(getPendingOrders(userId)).resolves.toEqual({
    orders: [{
      id: expect.any(String),
      ticker: 'AAPL',
      side: 'BUY',
      type: 'LIMIT',
      status: 'PENDING',
      quantity: 1,
      limitPrice: null,
      reservedCash: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
    }],
  });
});
