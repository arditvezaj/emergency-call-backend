// src/profile/profile.service.ts
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { UpdateProfileDto, ChangePasswordDto } from './dto/update-profile.dto';

@Injectable()
export class ProfileService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getProfile(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('profiles') // Assuming your table is named 'profiles'
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      throw new NotFoundException('Profile not found');
    }

    return data;
  }

  async updateProfile(userId: string, updateData: UpdateProfileDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data;
  }

  async changePassword(userId: string, { newPassword }: ChangePasswordDto) {
    const supabase = this.supabaseService.getClient();

    // Uses the Supabase Admin API to update the user's auth data
    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return { message: 'Password updated successfully' };
  }
}
