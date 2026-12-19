import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionEntity } from './entities/transaction.entity';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto';
@Injectable()
export class TransactionRepository {
  constructor(@InjectRepository(TransactionEntity) private readonly repo: Repository<TransactionEntity>) {}
  findById(id: string) {
    return this.repo.findOneBy({ id });
  }
  async findByParams(p: GetTransactionsFilterDto) {
    const q = this.repo.createQueryBuilder('t');
    if (p.ids?.length) q.andWhere('t.id IN (:...ids)', { ids: p.ids });
    if (p.userIds?.length) q.andWhere('t.userId IN (:...userIds)', { userIds: p.userIds });
    if (p.amounts?.length) q.andWhere('t.amount IN (:...amounts)', { amounts: p.amounts });
    if (p.transactionType) q.andWhere('t.type=:type', { type: p.transactionType });
    if (p.status) q.andWhere('t.status=:status', { status: p.status });
    const [items, total] = await q
      .orderBy('t.createdAt', 'DESC')
      .addOrderBy('t.id', 'ASC')
      .take(p.take || 20)
      .skip(p.skip || 0)
      .getManyAndCount();
    return { items, total };
  }
}
