import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { Platform } from './dto/login.dto';
import { UsersService } from '../users/users.service';
import { SupabaseService } from '../supabase/supabase.service';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../common/enums/role.enum';

/** Fake Supabase client whose every query resolves to `result`. */
function fakeSupabase(result: unknown) {
  const query: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => resolve(result),
  };
  for (const method of [
    'select',
    'insert',
    'delete',
    'eq',
    'in',
    'maybeSingle',
  ]) {
    query[method] = () => query;
  }
  return {
    getClient: () => ({ from: () => query }),
  } as unknown as SupabaseService;
}

function createService(result: unknown) {
  const supabase = fakeSupabase(result);
  return new AuthService(
    new UsersService(supabase),
    new JwtService({ secret: 'test' }),
    supabase,
  );
}

const credentials = {
  email: 'ana@example.com',
  password: 'secret123',
  platform: Platform.Mobile,
};

describe('AuthService', () => {
  it('never returns the password hash on login', async () => {
    const service = createService({
      data: [
        {
          id: 'user-1',
          email: credentials.email,
          role: Role.User,
          password: await bcrypt.hash(credentials.password, 4),
        },
      ],
      error: null,
    });

    const result = await service.login(credentials);

    expect(result.user.id).toBe('user-1');
    expect(result.user).not.toHaveProperty('password');
  });

  it('rejects unknown accounts with 401', async () => {
    await expect(
      createService({ data: [], error: null }).login(credentials),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('ignores capitals in the email, but prefers an exact match', async () => {
    const password = await bcrypt.hash(credentials.password, 4);
    const lower = { id: 'lower', email: 'ana@example.com', password };
    const mixed = { id: 'mixed', email: 'Ana@Example.com', password };
    const login = (data: object[]) =>
      createService({
        data: data.map((user) => ({ ...user, role: Role.User })),
        error: null,
      }).login({ ...credentials, email: 'Ana@Example.com' });

    expect((await login([lower])).user.id).toBe('lower');
    expect((await login([lower, mixed])).user.id).toBe('mixed');
  });

  it('reports a database outage as 503, not as invalid credentials', async () => {
    const outage = { message: 'TypeError: fetch failed', code: '' };

    await expect(
      createService({ data: null, error: outage }).login(credentials),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
