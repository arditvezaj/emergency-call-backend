import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { SupabaseService } from '../supabase/supabase.service';
import { Role } from '../common/enums/role.enum';
import { CenterType } from '../common/enums/center-type.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateAdministrationDto } from './dto/create-administration.dto';
import { UpdateAdministrationProfileDto } from './dto/update-administration-profile.dto';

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

    const { data: existing } = await client
      .from('users')
      .select('id')
      .eq('email', dto.email)
      .single();

    if (existing) {
      throw new ConflictException('Email already in use');
    }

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
      throw new Error(error.message);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async createAdministration(
    dto: CreateAdministrationDto,
  ): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const { data: existing } = await client
      .from('users')
      .select('id')
      .eq('email', dto.email)
      .single();

    if (existing) {
      throw new ConflictException('Email already in use');
    }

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
      throw new Error(error.message);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async updateProfile(
    id: string,
    dto: UpdateProfileDto,
  ): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const updates: Partial<Record<string, unknown>> = { ...dto };

    if (dto.password) {
      updates.password = await bcrypt.hash(dto.password, 10);
    }

    const { data, error } = await client
      .from('users')
      .update(updates)
      .eq('id', id)
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async updateAdministrationProfile(
    id: string,
    dto: UpdateAdministrationProfileDto,
  ): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const updates: Partial<Record<string, unknown>> = { ...dto };

    if (dto.password) {
      updates.password = await bcrypt.hash(dto.password, 10);
    }

    const { data, error } = await client
      .from('users')
      .update(updates)
      .eq('id', id)
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data as unknown as Omit<User, 'password'>;
  }

  async findByEmail(email: string): Promise<User | null> {
    const client = this.supabaseService.getClient();

    const { data, error } = await client
      .from('users')
      .select(`password, ${PUBLIC_FIELDS}`)
      .eq('email', email)
      .single();

    if (error || !data) {
      return null;
    }

    return data as unknown as User;
  }

  async findById(id: string): Promise<Omit<User, 'password'>> {
    const client = this.supabaseService.getClient();

    const { data, error } = await client
      .from('users')
      .select(PUBLIC_FIELDS)
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException('User not found');
    }

    return data as unknown as Omit<User, 'password'>;
  }
}
