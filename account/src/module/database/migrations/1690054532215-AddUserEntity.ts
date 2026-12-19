import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserEntity1690054532215 implements MigrationInterface {
  name = 'AddUserEntity1690054532215';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user" ("user_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "login" character varying NOT NULL, "phone" character varying(10) NOT NULL, "firstName" character varying NOT NULL, "lastName" character varying NOT NULL, "passwordHash" character varying NOT NULL, "passwordSalt" character varying NOT NULL, CONSTRAINT "PK_758b8ce7c18b9d347461b30228d" PRIMARY KEY ("user_id")); COMMENT ON COLUMN "user"."user_id" IS 'Идентификатор пользователя'; COMMENT ON COLUMN "user"."login" IS 'Логин пользователя'; COMMENT ON COLUMN "user"."phone" IS 'Номер телефона пользователя'; COMMENT ON COLUMN "user"."firstName" IS 'Имя'; COMMENT ON COLUMN "user"."lastName" IS 'Фамилия'; COMMENT ON COLUMN "user"."passwordHash" IS 'Хэш пароля'; COMMENT ON COLUMN "user"."passwordSalt" IS 'Соль пароля'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "user"`);
  }
}
