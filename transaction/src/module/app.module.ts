import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { KafkaModule } from '../config/kafka/kafka.module';
import { TransactionModule } from './transaction/transaction.module';
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), DatabaseModule, KafkaModule, TransactionModule] })
export class AppModule {}
