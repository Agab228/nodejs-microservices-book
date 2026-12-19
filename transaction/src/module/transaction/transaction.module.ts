import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEntity } from './entities/transaction.entity';
import { TransactionService } from './transaction.service';
import { TransactionRepository } from './transaction.repository';
import { TransactionController } from './transaction.controller';
import { TransactionKafkaController } from './transaction.kafka-controller';
@Module({
  imports: [TypeOrmModule.forFeature([TransactionEntity])],
  providers: [TransactionService, TransactionRepository],
  controllers: [TransactionController, TransactionKafkaController],
})
export class TransactionModule {}
