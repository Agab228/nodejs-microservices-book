import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndexForLoginAndPhone1691008721966 implements MigrationInterface {
  name = 'AddIndexForLoginAndPhone1691008721966';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE INDEX "IDX_879e6347c8b70d3698eeefee76" ON "user" ("user_id", "phone") `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_879e6347c8b70d3698eeefee76"`);
  }
}
