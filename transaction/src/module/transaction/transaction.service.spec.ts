import { TransactionService } from './transaction.service';
import { TransactionType as T, TransactionStatus as S } from './transaction.types';
describe('Saga transitions', () => {
  let tx: any, m: any, service: TransactionService;
  beforeEach(() => {
    tx = { id: 'tx', userId: 'sender', recipient: 'receiver', amount: '100', type: T.TRANSFER, status: S.INPROGRESS, step: 'DEBIT' };
    m = { findOne: jest.fn(async () => tx), query: jest.fn(async () => []), save: jest.fn(async (x) => x) };
    service = new TransactionService({ transaction: (fn) => fn(m) } as any, {} as any);
  });
  it('does not credit the recipient after failed debit', async () => {
    await service.updateStatus({ transactionId: 'tx', step: 'DEBIT', status: 'FAILED' });
    expect(tx.status).toBe(S.FAILED);
    expect(m.query).not.toHaveBeenCalled();
  });
  it('enqueues compensation if credit fails', async () => {
    tx.step = 'CREDIT';
    await service.updateStatus({ transactionId: 'tx', step: 'CREDIT', status: 'FAILED' });
    expect(tx.step).toBe('COMPENSATE');
    expect(tx.status).toBe(S.INPROGRESS);
    expect(JSON.parse(m.query.mock.calls[0][1][2])).toMatchObject({ userId: 'sender', transactionType: 'DEPOSIT', step: 'COMPENSATE' });
  });
  it('ignores a duplicate result for a previous step', async () => {
    tx.step = 'CREDIT';
    await service.updateStatus({ transactionId: 'tx', step: 'DEBIT', status: 'COMPLETED' });
    expect(m.query).not.toHaveBeenCalled();
    expect(m.save).not.toHaveBeenCalled();
  });
  it('commits both ledger legs with the same SQL transaction', async () => {
    tx.step = 'CREDIT';
    await service.updateStatus({ transactionId: 'tx', step: 'CREDIT', status: 'COMPLETED' });
    expect(tx.status).toBe(S.COMPLETED);
    expect(m.query.mock.calls.map((x) => x[1][2])).toEqual(['-100', '100']);
  });
});
