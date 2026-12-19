import 'dotenv/config';
import { RedisModuleOptions } from './redis.interface';
export const redisOptionsModuleFactory = (): RedisModuleOptions => ({
  config: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 16379),
    password: process.env.REDIS_PASSWORD,
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  },
});
