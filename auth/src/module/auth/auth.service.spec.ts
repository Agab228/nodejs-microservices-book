import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
describe('Auth refresh regression', () => {
  const config = new ConfigService({
    JWT_ALG: 'HS256',
    JWT_ACCESS_SECRET: 'access-test-secret',
    JWT_REFRESH_SECRET: 'refresh-test-secret',
    JWT_ACCESS_EXP: '1h',
    JWT_REFRESH_EXP: '24h',
  });
  const jwt = new JwtService();
  const account = { GetUsersByFilter: jest.fn(), verification: jest.fn() };
  const redis = { set: jest.fn(), get: jest.fn() };
  const service = new AuthService(redis as any, account as any, jwt, config);
  beforeEach(() => jest.clearAllMocks());
  it('uses the Redis cache after successful password verification', async () => {
    redis.get.mockResolvedValue('cached-id');
    account.verification.mockResolvedValue(true);
    expect(
      (await service.login({ login: 'alice', password: 'password' })).access,
    ).toBeTruthy();
    expect(account.GetUsersByFilter).not.toHaveBeenCalled();
  });
  it('refreshes an existing user (the book condition was inverted)', async () => {
    account.GetUsersByFilter.mockResolvedValue({
      items: [{ userId: 'id', login: 'alice' }],
    });
    const refresh = jwt.sign(
      { userId: 'id', login: 'alice' },
      { secret: 'refresh-test-secret' },
    );
    expect((await service.refreshToken({ refresh })).access).toBeTruthy();
  });
  it('rejects a deleted user', async () => {
    account.GetUsersByFilter.mockResolvedValue({ items: [] });
    const refresh = jwt.sign(
      { userId: 'id' },
      { secret: 'refresh-test-secret' },
    );
    await expect(service.refreshToken({ refresh })).rejects.toMatchObject({
      status: 404,
    });
  });
  it('rejects an expired token before account lookup', async () => {
    const refresh = jwt.sign(
      { userId: 'id' },
      { secret: 'refresh-test-secret', expiresIn: -1 },
    );
    await expect(service.refreshToken({ refresh })).rejects.toMatchObject({
      status: 401,
    });
    expect(account.GetUsersByFilter).not.toHaveBeenCalled();
  });
});
