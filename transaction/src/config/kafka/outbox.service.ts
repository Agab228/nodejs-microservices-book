import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { KafkaService } from './kafka.service';
@Injectable()
export class OutboxService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: NodeJS.Timeout;
  private busy = false;
  private readonly logger = new Logger('Outbox');
  constructor(
    private readonly db: DataSource,
    private readonly kafka: KafkaService,
  ) {}
  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.flush(), 300);
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.db.transaction(async (manager) => {
        const events = await manager.query('SELECT * FROM outbox_event ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED');
        for (const event of events) {
          await this.kafka.produce({ eventName: event.event_name, data: event.payload });
          await manager.query('DELETE FROM outbox_event WHERE id=$1', [event.id]);
        }
      });
    } catch (error) {
      this.logger.warn(`Will retry outbox: ${error.message}`);
    } finally {
      this.busy = false;
    }
  }
}
