import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { UsersService, User } from '../users/users.service';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginDto, Platform } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { Role } from '../common/enums/role.enum';
import { dbException } from '../common/db-error';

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

    const role = user.role;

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

    // Never let the password hash leave the server
    const publicUser: Partial<User> = { ...user };
    delete publicUser.password;
    return this.generateTokens(publicUser as Omit<User, 'password'>);
  }

  async refresh(dto: RefreshTokenDto) {
    const client = this.supabaseService.getClient();

    // Delete-and-return makes the token single-use even if two requests race
    const { data, error } = await client
      .from('refresh_tokens')
      .delete()
      .eq('token', dto.refresh_token)
      .select('user_id, expires_at')
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to refresh session');

    const stored = data as { user_id: string; expires_at: string } | null;
    if (!stored) throw new UnauthorizedException('Invalid refresh token');

    if (new Date(stored.expires_at) < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    try {
      const user = await this.usersService.findById(stored.user_id);
      return await this.generateTokens(user);
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      throw err;
    }
  }

  async logout(userId: string) {
    const { error } = await this.supabaseService
      .getClient()
      .from('refresh_tokens')
      .delete()
      .eq('user_id', userId);

    if (error) throw dbException(error, 'Failed to log out');

    return { message: 'Logged out successfully' };
  }

  private async generateTokens(user: Omit<User, 'password'>) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    const refreshToken = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_TTL_DAYS);

    const { error } = await this.supabaseService
      .getClient()
      .from('refresh_tokens')
      .insert({
        user_id: user.id,
        token: refreshToken,
        expires_at: expiresAt.toISOString(),
      });

    if (error) throw dbException(error, 'Failed to create session');

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 7 * 24 * 60 * 60,
      user,
    };
  }
}
