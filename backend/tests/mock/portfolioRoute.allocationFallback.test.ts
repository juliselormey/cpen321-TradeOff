import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Prisma } from '../../src/generated/prisma/client';
import { createApp } from '../../src/app';
import { db } from '../../src/prisma/db';
import * as valuation from '../../src/market/valuation';
import { mockTransactions } from '../helpers/mockDb';

jest.mock('../../src/prisma/db', () => jest.requireActual<typeof import('../helpers/mockDb')>('../helpers/mockDb').mockDbModule());
jest.mock('../../src/market/valuation', () => ({
  ...jest.requireActual<typeof import('../../src/market/valuation')>('../../src/market/valuation'),
  loadPrices: jest.fn(),
  valuePortfolio: jest.fn(),
}));

const app = createApp();
const secret = 'portfolio-allocation-coverage-secret';
const decimal = (value: number) => new Prisma.Decimal(value);

beforeEach(() => {
  jest.resetAllMocks();
  const transactionDb: { $transaction: unknown } = db;
  mockTransactions(transactionDb);
  process.env.JWT_SECRET = secret;
  jest.mocked(db.user.findUnique).mockResolvedValue({ id: 'user-1', isBanned: false } as never);
  jest.mocked(db.account.findUnique).mockResolvedValue(null);
  jest.mocked(db.position.findMany).mockResolvedValue([] as never);
  jest.mocked(db.trade.findMany).mockResolvedValue([] as never);
  jest.mocked(db.order.findMany).mockResolvedValue([] as never);
  jest.mocked(valuation.loadPrices).mockResolvedValue(new Map());
  jest.mocked(valuation.valuePortfolio).mockReturnValue({
    cash: decimal(100),
    reservedCash: decimal(0),
    totalValue: decimal(100),
    profitLoss: decimal(0),
    returnPercent: null,
    holdings: [],
    allocation: [{ label: 'Unmatched', percentage: 100 }],
  } as never);
});

it('returns null value for an allocation slice with no matching holding', async () => {
  const token = jwt.sign({ sub: 'user-1' }, secret);
  const response = await request(app).get('/api/portfolio')
    .set('Authorization', `Bearer ${token}`);

  expect(response.body.allocation).toEqual([
    expect.objectContaining({ label: 'Unmatched', value: null }),
  ]);
});
