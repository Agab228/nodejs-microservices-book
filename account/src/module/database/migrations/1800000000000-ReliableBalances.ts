import { MigrationInterface, QueryRunner } from 'typeorm';
export class ReliableBalances1800000000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "user" ADD "middleName" varchar NOT NULL DEFAULT '', ADD email varchar NOT NULL DEFAULT ''`);
    await q.query(`CREATE UNIQUE INDEX user_login_active ON "user" (login) WHERE "isDeleted"=false`);
    await q.query(`CREATE UNIQUE INDEX user_phone_active ON "user" (phone) WHERE "isDeleted"=false`);
    await q.query(`ALTER TABLE "user" ADD CONSTRAINT nonnegative_balance CHECK (balance::numeric >= 0)`);
    await q.query(`CREATE TABLE balance_operation (operation_id varchar PRIMARY KEY, payload jsonb NOT NULL)`);
    await q.query(
      `CREATE TABLE outbox_event (id uuid PRIMARY KEY, event_name varchar NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
    );
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE outbox_event, balance_operation');
    await q.query('DROP INDEX user_login_active, user_phone_active');
    await q.query(`ALTER TABLE "user" DROP CONSTRAINT nonnegative_balance, DROP COLUMN "middleName", DROP COLUMN email`);
  }
}
