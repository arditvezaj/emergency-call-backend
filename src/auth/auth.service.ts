import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { UsersService, User } from '../users/users.service';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginDto, Platform } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Role } from '../common/enums/role.enum';

const REFRESH_TOKEN_TTL_DAYS = 30;

const DASHBOARD_ROLES: Role[] = [Role.Center, Role.Admin];
const MOBILE_ROLES: Role[] = [Role.User];

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly supabaseService: SupabaseService,
  ) {}

  async register(createUserDto: CreateUserDto) {
    const user = await this.usersService.register(createUserDto);
    return { message: 'User registered successfully', user };
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user || !(await bcrypt.compare(loginDto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const role = user.role as Role;

    if (loginDto.platform === Platform.Mobile && !MOBILE_ROLES.includes(role)) {
      throw new UnauthorizedException(
        'Center and admin accounts must log in via the dashboard',
      );
    }

    if (
      loginDto.platform === Platform.Dashboard &&
      !DASHBOARD_ROLES.includes(role)
    ) {
      throw new UnauthorizedException(
        'User accounts can only log in via the mobile app',
      );
    }

    return this.generateTokens(user);
  }

  async refresh(dto: RefreshTokenDto) {
    const client = this.supabaseService.getClient();

    const { data: stored, error } = await client
      .from('refresh_tokens')
      .select('user_id, expires_at')
      .eq('token', dto.refresh_token)
      .single();

    if (error || !stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (new Date(stored.expires_at as string) < new Date()) {
      await client
        .from('refresh_tokens')
        .delete()
        .eq('token', dto.refresh_token);
      throw new UnauthorizedException('Refresh token expired');
    }

    await client.from('refresh_tokens').delete().eq('token', dto.refresh_token);

    const user = await this.usersService.findById(stored.user_id as string);
    return this.generateTokens(user as unknown as User);
  }

  async logout(userId: string) {
    await this.supabaseService
      .getClient()
      .from('refresh_tokens')
      .delete()
      .eq('user_id', userId);

    return { message: 'Logged out successfully' };
  }

  private async generateTokens(user: Omit<User, 'password'>) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const refreshToken = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_TTL_DAYS);

    await this.supabaseService.getClient().from('refresh_tokens').insert({
      user_id: user.id,
      token: refreshToken,
      expires_at: expiresAt.toISOString(),
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 7 * 24 * 60 * 60,
      user,
    };
  }
}
