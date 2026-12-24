import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getContacts(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('contacts')
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false });

    if (error) {
      throw new InternalServerErrorException('Failed to fetch contacts');
    }

    return data;
  }

  async createContact(userId: string, dto: CreateContactDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('contacts')
      .insert({
        userId,
        name: dto.name,
        phoneNumber: dto.phoneNumber,
        email: dto.email ?? null,
        relationship: dto.relationship ?? null,
      })
      .select()
      .single();

    if (error) {
      throw new InternalServerErrorException('Failed to create contact');
    }

    return data;
  }

  async deleteContact(userId: string, contactId: string) {
    const supabase = this.supabaseService.getClient();

    const { data: existing, error: fetchError } = await supabase
      .from('contacts')
      .select('id')
      .eq('id', contactId)
      .eq('userId', userId)
      .single();

    if (fetchError || !existing) {
      throw new NotFoundException('Contact not found');
    }

    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', contactId);

    if (error) {
      throw new InternalServerErrorException('Failed to delete contact');
    }

    return { message: 'Contact deleted successfully' };
  }
}
