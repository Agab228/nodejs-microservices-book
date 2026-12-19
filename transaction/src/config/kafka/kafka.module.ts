import { Module } from '@nestjs/common';
import { KafkaService } from './kafka.service';
import { OutboxService } from './outbox.service';
@Module({ providers: [KafkaService, OutboxService], exports: [KafkaService] })
export class KafkaModule {}
