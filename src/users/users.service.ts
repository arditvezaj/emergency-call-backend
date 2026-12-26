import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { SupabaseService } from '../supabase/supabase.service';
import { Role } from '../common/enums/role.enum';
import { DbError, dbException } from '../common/db-error';
import { CenterType } from '../common/enums/center-type.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateAdministrationDto } from './dto/create-administration.dto';

export interface User {
  id: string;
  email: string;
  password: string;
  role: Role;
  createdAt: string;

  // User-specific fields
  fullName: string | null;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  height: number | null;
  weight: number | null;
  photoUri: string | null;
  bloodType: string | null;
  allergies: string[] | null;
  conditions: string[] | null;
  medications: string | null;

  // Administration-specific fields
  centerName: string | null;
  centerType: CenterType | null;
  locationAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  emergencyPhoneNumber: string | null;
  operatingHours: string | null;
  coverageArea: string | null;
  description: string | null;
  logoUri: string | null;
  isActive: boolean | null;
}

const PUBLIC_FIELDS = [
  'id',
  'email',
  'role',
  'createdAt',
  // user fields
  'fullName',
  'phoneNumber',
  'dateOfBirth',
  'height',
  'weight',
  'photoUri',
  'bloodType',
  'allergies',
  'conditions',
  'medications',
  // administration fields
  'centerName',
  'centerType',
  'locationAddress',
  'latitude',
  'longitude',
  'emergencyPhoneNumber',
  'operatingHours',
  'coverageArea',
  'description',
  'logoUri',
  'isActive',
].join(', ');

@Injectable()
export class UsersService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async register(dto: CreateUserDto): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const { data, error } = await client
      .from('users')
      .insert({
        fullName: dto.fullName,
        email: dto.email,
        phoneNumber: dto.phoneNumber,
        dateOfBirth: dto.dateOfBirth,
        password: hashedPassword,
        role: Role.User,
      })
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw this.insertException(error);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async createAdministration(
    dto: CreateAdministrationDto,
  ): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const { data, error } = await client
      .from('users')
      .insert({
        email: dto.email,
        password: hashedPassword,
        role: Role.Center,
        centerName: dto.centerName,
        centerType: dto.centerType,
        locationAddress: dto.locationAddress,
        latitude: dto.latitude,
        longitude: dto.longitude,
        phoneNumber: dto.phoneNumber,
        emergencyPhoneNumber: dto.emergencyPhoneNumber ?? null,
        operatingHours: dto.operatingHours ?? null,
        coverageArea: dto.coverageArea ?? null,
        description: dto.description ?? null,
        photoUri: dto.photoUri ?? null,
        logoUri: dto.logoUri ?? null,
        isActive: true,
      })
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw this.insertException(error);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async findByEmail(email: string): Promise<User | null> {
    const client = this.supabaseService.getClient();

    const { data, error } = await client
      .from('users')
      .select(`password, ${PUBLIC_FIELDS}`)
      // Accounts from before emails were normalized may contain capitals
      .in('email', [...new Set([email, email.trim().toLowerCase()])]);

    // Do not report a database outage as "Invalid credentials"
    if (error) throw dbException(error, 'Failed to look up account');

    const users = data as unknown as User[];
    return users.find((user) => user.email === email) ?? users[0] ?? null;
  }

  async findById(id: string): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const { data, error } = await client
      .from('users')
      .select(PUBLIC_FIELDS)
      .eq('id', id)
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to look up account');

    if (!data) {
      throw new NotFoundException('User not found');
    }

    return data as unknown as Omit<User, 'password'>;
  }

  // The unique constraint on email is the source of truth, so concurrent
  // sign-ups with the same address cannot slip through.
  private insertException(error: DbError) {
    return error.code === '23505'
      ? new ConflictException('Email already in use')
      : dbException(error, 'Failed to create account');
  }
}
