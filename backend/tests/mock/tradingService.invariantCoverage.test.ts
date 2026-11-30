import { Prisma } from '../../src/generated/prisma/client';
import { db } from '../../src/prisma/db';
import { availableShares, getServerPrice, runSerializable } from '../../src/trading/settlement';
import { parseOrder } from '../../src/trading/orderInput';
import { placeOrder } from '../../src/trading/service';

jest.mock('../../src/prisma/db', () => jest.requireActual<typeof import('../helpers/mockDb')>('../helpers/mockDb').mockDbModule());
jest.mock('../../src/trading/orderInput', () => ({ parseOrder: jest.fn() }));
jest.mock('../../src/trading/settlement', () => ({
  OrderError: class OrderError extends Error {
    constructor(readonly status: number, message: string) { super(message); }
  },
  availableShares: jest.fn(), fillOrder: jest.fn(), getServerPrice: jest.fn(), runSerializable: jest.fn(),
}));

const transactionDb = {
  account: { upsert: jest.fn(), findUniqueOrThrow: jest.fn() },
  order: { create: jest.fn() },
  position: { findUnique: jest.fn() },
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getServerPrice).mockResolvedValue(new Prisma.Decimal(100));
  jest.mocked(availableShares).mockResolvedValue(new Prisma.Decimal(5));
  jest.mocked(runSerializable).mockImplementation(async callback => callback(transactionDb as never));
  transactionDb.account.upsert.mockResolvedValue({ cashBalance: new Prisma.Decimal(10_000) });
  transactionDb.account.findUniqueOrThrow.mockResolvedValue({ cashBalance: new Prisma.Decimal(10_000) });
  transactionDb.order.create.mockResolvedValue({ id: 'order-1' });
  transactionDb.position.findUnique.mockResolvedValue(null);
});

it('rejects an invalid limit order even if the parser returns one without a limit', async () => {
  jest.mocked(parseOrder).mockReturnValue({
    ticker: 'AAPL', side: 'BUY', type: 'LIMIT', quantity: 1, limitPrice: null,
  } as never);

  await expect(placeOrder('user-1', 'LIMIT', {})).rejects.toMatchObject({
    status: 400, message: 'Limit price is required for limit orders',
  });
});

it('formats a pending malformed non-market order with a missing limit safely', async () => {
  jest.mocked(parseOrder).mockReturnValue({
    ticker: 'AAPL', side: 'SELL', type: 'OTHER', quantity: 1, limitPrice: null,
  } as never);

  await expect(placeOrder('user-1', 'LIMIT', {})).resolves.toMatchObject({
    status: 'PENDING', message: 'OTHER SELL placed @ $null (shares reserved)',
  });
});
