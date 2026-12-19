import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Kafka, Producer } from 'kafkajs';
import { KafkaEvent } from './kafka.interface';
@Injectable()
export class KafkaService implements OnModuleDestroy {
  private producer: Producer;
  private connection: Promise<void>;
  constructor() {
    this.producer = new Kafka({
      clientId: `${process.env.KAFKA_CLIENT_ID}-outbox`,
      brokers: (process.env.KAFKA_CLIENT_BROKERS || '127.0.0.1:29092').split(','),
    }).producer();
  }
  async produce(event: KafkaEvent<unknown>): Promise<void> {
    this.connection ||= this.producer.connect();
    await this.connection;
    await this.producer.send({ topic: event.eventName, messages: [{ value: JSON.stringify(event.data) }], acks: -1 });
  }
  async onModuleDestroy() {
    await this.producer.disconnect();
  }
}
