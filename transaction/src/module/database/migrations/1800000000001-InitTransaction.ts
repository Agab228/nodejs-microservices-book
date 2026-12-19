import { MigrationInterface, QueryRunner } from 'typeorm';
export class InitTransaction1800000000001 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE "transaction" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL,
   recipient uuid,amount varchar NOT NULL,type varchar NOT NULL,status varchar NOT NULL DEFAULT 'IN_PROGRESS',
   step varchar NOT NULL,reason varchar,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE INDEX transaction_user ON "transaction"("userId",created_at)`);
    await q.query(
      `CREATE TABLE ledger_entry (id bigserial PRIMARY KEY,transaction_id uuid NOT NULL REFERENCES "transaction"(id),user_id uuid NOT NULL,amount varchar NOT NULL,UNIQUE(transaction_id,user_id))`,
    );
    await q.query(
      `CREATE TABLE outbox_event (id uuid PRIMARY KEY,event_name varchar NOT NULL,payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())`,
    );
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE outbox_event,ledger_entry,"transaction"');
  }
}
