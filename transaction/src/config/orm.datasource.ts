import 'dotenv/config';
import { DataSource } from 'typeorm';
import migrations from '../module/database/migrations';
import { TransactionEntity } from '../module/transaction/entities/transaction.entity';
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [TransactionEntity],
  migrations,
  synchronize: false,
  migrationsTableName: process.env.DB_MIGRATIONS_TABLE_NAME,
});
