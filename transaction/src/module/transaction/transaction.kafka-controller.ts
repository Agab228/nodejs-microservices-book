import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { TransactionService } from './transaction.service';
import { BalanceChanged } from './transaction.types';
@Controller()
export class TransactionKafkaController {
  constructor(private readonly transactions: TransactionService) {}
  @EventPattern('BalanceChanged') handle(@Payload() event: BalanceChanged) {
    return this.transactions.updateStatus(event);
  }
}
