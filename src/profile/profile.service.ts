import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { SupabaseService } from '../supabase/supabase.service';
import {
  ChangePasswordDto,
  EditAdminProfileDto,
  EditCenterProfileDto,
  EditProfileDto,
} from './dto/update-profile.dto';
import { dbException } from '../common/db-error';

const PUBLIC_FIELDS = [
  'id',
  'email',
  'role',
  'createdAt',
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
export class ProfileService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getProfile(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('users')
      .select(PUBLIC_FIELDS)
      .eq('id', userId)
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to fetch profile');
    if (!data) throw new NotFoundException('Profile not found');
    return data;
  }

  async updateProfile(userId: string, dto: EditProfileDto) {
    // Only include fields that have a meaningful value.
    // Empty strings are treated as "no change" to avoid overwriting real data.
    // null is only allowed for photoUri (to explicitly clear the photo).
    const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '';

    const updates: Record<string, unknown> = {};
    if (hasValue(dto.name)) updates.fullName = dto.name;
    if (hasValue(dto.phone)) updates.phoneNumber = dto.phone;
    if (hasValue(dto.dateOfBirth)) updates.dateOfBirth = dto.dateOfBirth;
    if (dto.weight !== undefined && dto.weight !== null)
      updates.weight = dto.weight;
    if (dto.height !== undefined && dto.height !== null)
      updates.height = dto.height;
    if (hasValue(dto.bloodType)) updates.bloodType = dto.bloodType;
    if (dto.allergies !== undefined) updates.allergies = dto.allergies;
    if (hasValue(dto.medications)) updates.medications = dto.medications;
    if (dto.conditions !== undefined) updates.conditions = dto.conditions;
    // photoUri can be null to explicitly clear the stored photo
    if (dto.photoUri !== undefined) updates.photoUri = dto.photoUri;

    return this.saveProfile(userId, updates);
  }

  updateAdministrationProfile(userId: string, dto: EditCenterProfileDto) {
    return this.saveProfile(userId, { ...dto });
  }

  updateAdminProfile(userId: string, dto: EditAdminProfileDto) {
    return this.saveProfile(userId, { ...dto });
  }

  async changePassword(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ) {
    const supabase = this.supabaseService.getClient();

    const { data, error: fetchError } = await supabase
      .from('users')
      .select('password')
      .eq('id', userId)
      .maybeSingle();

    if (fetchError) throw dbException(fetchError, 'Failed to update password');
    if (!data) throw new NotFoundException('Profile not found');

    const { password } = data as { password: string };
    if (!(await bcrypt.compare(currentPassword, password))) {
      throw new BadRequestException('Current password is incorrect');
    }

    const { error } = await supabase
      .from('users')
      .update({ password: await bcrypt.hash(newPassword, 10) })
      .eq('id', userId);

    if (error) throw dbException(error, 'Failed to update password');

    // Other devices must sign in again once their access token expires
    const { error: revokeError } = await supabase
      .from('refresh_tokens')
      .delete()
      .eq('user_id', userId);

    if (revokeError) throw dbException(revokeError, 'Failed to end sessions');

    return { message: 'Password updated successfully' };
  }

  async deleteAccount(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)
      .in('role', ['user', 'center'])
      .select('id')
      .maybeSingle();

    if (error) {
      throw dbException(error, 'Failed to delete account');
    }

    if (!data) {
      throw new NotFoundException('Account not found');
    }

    return { success: true, message: 'Account deleted successfully' };
  }

  private async saveProfile(userId: string, updates: Record<string, unknown>) {
    // Postgres rejects an empty UPDATE; nothing changed, so return as is
    if (Object.values(updates).every((value) => value === undefined)) {
      return this.getProfile(userId);
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select(PUBLIC_FIELDS)
      .maybeSingle();

    if (error?.code === '23505') {
      throw new ConflictException('Email already in use');
    }
    if (error) throw dbException(error, 'Failed to update profile');
    if (!data) throw new NotFoundException('Profile not found');
    return data;
  }
}
