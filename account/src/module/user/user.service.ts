import * as crypto from 'node:crypto';
import * as argon from 'argon2';
import { Injectable, ConflictException, NotFoundException, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRepository } from './user.repository';
import { GetUsersFilterDto } from './dto/get-users-filter.dto';
import { UserDto } from './dto/user.dto';
import { SignInDto } from './dto/sign-in.dto';
import { REDIS_TOKEN } from '../../config/redis/redis.constant';
import Redis from 'ioredis';
import { EventTransactionSavedData } from './user.types';
import { UserEntity } from './entities/user.entity';
@Injectable()
export class UserService {
  constructor(
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
    private readonly userRepository: UserRepository,
    private readonly db: DataSource,
  ) {}
  async create(dto: CreateUserDto) {
    const { password, ...user } = dto;
    const salt = crypto.randomBytes(32);
    const passwordHash = await argon.hash(password, { salt });
    try {
      const created = await this.userRepository.createUser({ ...user, passwordHash, passwordSalt: salt.toString('hex') });
      await this.redis.del(`login:${user.login}`);
      return new UserDto(created);
    } catch (e) {
      if (e.code === '23505') throw new ConflictException('User already exists');
      throw e;
    }
  }
  async verification({ login, password }: SignInDto): Promise<boolean> {
    const user = await this.userRepository.findByLogin(login);
    return !!user && argon.verify(user.passwordHash, password);
  }
  async findAll(dto: GetUsersFilterDto) {
    const { items, total } = await this.userRepository.findAndCount(dto);
    return { items: items.map((x) => new UserDto(x)), total };
  }
  async findOne(id: string) {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return new UserDto(user);
  }
  async update(id: string, dto: UpdateUserDto) {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('User not found');
    const { password, ...data } = dto;
    if (password) {
      const salt = crypto.randomBytes(32);
      Object.assign(data, { passwordHash: await argon.hash(password, { salt }), passwordSalt: salt.toString('hex') });
    }
    try {
      await this.userRepository.updateUser({ ...data, userId: id });
    } catch (e) {
      if (e.code === '23505') throw new ConflictException('User already exists');
      throw e;
    }
    await this.redis.del(`login:${user.login}`);
    return this.findOne(id);
  }
  async remove(id: string) {
    const user = await this.userRepository.findById(id);
    if (!user) throw new NotFoundException('User not found');
    await this.userRepository.deleteUser(id);
    await this.redis.del(`login:${user.login}`);
  }
  async changeBalance(params: EventTransactionSavedData & { step?: string }) {
    // Infrastructure failures propagate so Kafka can redeliver. Only business refusals become FAILED.
    const { userId, amount, transactionId, transactionType } = params;
    const step = params.step || 'SINGLE';
    const operationId = `${transactionId}:${step}`;
    await this.db.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [operationId]);
      const old = await manager.query('SELECT payload FROM balance_operation WHERE operation_id=$1', [operationId]);
      if (old.length) return;
      const user = await manager.getRepository(UserEntity).findOne({ where: { userId }, lock: { mode: 'pessimistic_write' } });
      const valid = /^[1-9]\d{0,29}$/.test(amount) && ['DEPOSIT', 'WITHDRAWL'].includes(transactionType);
      // Compensation may restore funds to a deleted account; an ordinary operation may not use it.
      let reason = !valid ? 'Invalid operation' : !user || (user.isDeleted && step !== 'COMPENSATE') ? 'User not found' : '';
      let next = 0n;
      if (!reason) {
        next = BigInt(user.balance) + (transactionType === 'DEPOSIT' ? BigInt(amount) : -BigInt(amount));
        if (next < 0n) reason = 'Insufficient funds';
      }
      if (!reason) await manager.update(UserEntity, { userId }, { balance: next.toString() });
      const data = { transactionId, step, status: reason ? 'FAILED' : 'COMPLETED', reason };
      await manager.query('INSERT INTO balance_operation(operation_id,payload) VALUES ($1,$2)', [operationId, JSON.stringify(data)]);
      await manager.query('INSERT INTO outbox_event(id,event_name,payload) VALUES ($1,$2,$3)', [
        crypto.randomUUID(),
        'BalanceChanged',
        JSON.stringify(data),
      ]);
    });
  }
}
