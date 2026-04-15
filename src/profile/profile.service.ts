import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { EditProfileDto, ChangePasswordDto } from './dto/update-profile.dto';
import { UpdateAdministrationProfileDto } from '../users/dto/update-administration-profile.dto';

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
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Profile not found');
    }

    // Strip password before returning
    const { password: _pw, ...profile } = data as Record<string, unknown>;
    return profile;
  }

  async updateProfile(userId: string, dto: EditProfileDto) {
    const supabase = this.supabaseService.getClient();

    // Only include fields that have a meaningful value.
    // Empty strings are treated as "no change" to avoid overwriting real data.
    // null is only allowed for photoUri (to explicitly clear the photo).
    const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '';

    const updates: Record<string, unknown> = {};
    if (hasValue(dto.name)) updates.fullName = dto.name;
    if (hasValue(dto.phone)) updates.phoneNumber = dto.phone;
    if (hasValue(dto.dateOfBirth)) updates.dateOfBirth = dto.dateOfBirth;
    if (dto.weight !== undefined && dto.weight !== null) updates.weight = dto.weight;
    if (dto.height !== undefined && dto.height !== null) updates.height = dto.height;
    if (hasValue(dto.bloodType)) updates.bloodType = dto.bloodType;
    if (dto.allergies !== undefined) updates.allergies = dto.allergies;
    if (hasValue(dto.medications)) updates.medications = dto.medications;
    if (dto.conditions !== undefined) updates.conditions = dto.conditions;
    // photoUri can be null to explicitly clear the stored photo
    if (dto.photoUri !== undefined) updates.photoUri = dto.photoUri;

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data;
  }

  async updateAdministrationProfile(
    userId: string,
    dto: UpdateAdministrationProfileDto,
  ) {
    const supabase = this.supabaseService.getClient();

    const updates: Partial<Record<string, unknown>> = { ...dto };

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select(PUBLIC_FIELDS)
      .single();

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data;
  }

  async changePassword(userId: string, { newPassword }: ChangePasswordDto) {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return { message: 'Password updated successfully' };
  }
}
