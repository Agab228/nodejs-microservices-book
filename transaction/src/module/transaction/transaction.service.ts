import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { TransactionEntity } from './entities/transaction.entity';
import { TransactionRepository } from './transaction.repository';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto';
import { TransactionType as T, TransactionStatus as S, BalanceChanged } from './transaction.types';
@Injectable()
export class TransactionService {
  constructor(
    private readonly db: DataSource,
    private readonly repo: TransactionRepository,
  ) {}
  async create(dto: CreateTransactionDto) {
    if (dto.transactionType === T.TRANSFER && (!dto.recipient || dto.recipient === dto.userId))
      throw new BadRequestException('Transfer requires a different recipient');
    if (dto.transactionType !== T.TRANSFER && dto.recipient) throw new BadRequestException('Recipient is only valid for a transfer');
    return this.db.transaction(async (m) => {
      const tx = await m.save(
        TransactionEntity,
        m.create(TransactionEntity, {
          userId: dto.userId,
          recipient: dto.recipient,
          amount: dto.amount,
          type: dto.transactionType,
          step: dto.transactionType === T.TRANSFER ? 'DEBIT' : 'SINGLE',
        }),
      );
      await this.enqueue(m, tx, tx.userId, tx.type === T.DEPOSIT ? T.DEPOSIT : T.WITHDRAWL);
      return tx;
    });
  }
  private async enqueue(m: EntityManager, tx: TransactionEntity, userId: string, type: T) {
    await m.query('INSERT INTO outbox_event(id,event_name,payload) VALUES ($1,$2,$3)', [
      randomUUID(),
      'TransactionSaved',
      JSON.stringify({ userId, amount: tx.amount, transactionId: tx.id, transactionType: type, step: tx.step }),
    ]);
  }
  async updateStatus(event: BalanceChanged) {
    await this.db.transaction(async (m) => {
      const tx = await m.findOne(TransactionEntity, { where: { id: event.transactionId }, lock: { mode: 'pessimistic_write' } });
      if (!tx || tx.status !== S.INPROGRESS || tx.step !== event.step) return;
      const ok = event.status === 'COMPLETED';
      if (tx.step === 'SINGLE') {
        tx.status = ok ? S.COMPLETED : S.FAILED;
        tx.reason = event.reason || null;
      } else if (tx.step === 'DEBIT') {
        if (ok) {
          tx.step = 'CREDIT';
          await this.enqueue(m, tx, tx.recipient, T.DEPOSIT);
        } else {
          tx.status = S.FAILED;
          tx.reason = event.reason;
        }
      } else if (tx.step === 'CREDIT') {
        if (ok) tx.status = S.COMPLETED;
        else {
          tx.step = 'COMPENSATE';
          tx.reason = event.reason;
          await this.enqueue(m, tx, tx.userId, T.DEPOSIT);
        }
      } else if (tx.step === 'COMPENSATE') {
        if (!ok) throw new Error('Compensation must retry; manual investigation required');
        tx.status = S.FAILED;
      }
      if (tx.status === S.COMPLETED) {
        // All journal records use this transaction's manager: both transfer legs commit together.
        const sign = tx.type === T.DEPOSIT ? '' : '-';
        await m.query('INSERT INTO ledger_entry(transaction_id,user_id,amount) VALUES ($1,$2,$3)', [tx.id, tx.userId, sign + tx.amount]);
        if (tx.type === T.TRANSFER)
          await m.query('INSERT INTO ledger_entry(transaction_id,user_id,amount) VALUES ($1,$2,$3)', [tx.id, tx.recipient, tx.amount]);
      }
      await m.save(tx);
    });
  }
  async getTransaction(id: string) {
    const tx = await this.repo.findById(id);
    if (!tx) throw new NotFoundException();
    return tx;
  }
  getTransactions(dto: GetTransactionsFilterDto) {
    return this.repo.findByParams(dto);
  }
}
