import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { dbException } from '../common/db-error';
import { CreateContactDto } from './dto/create-contact.dto';

export interface Contact {
  id: string;
  userId: string;
  name: string;
  phoneNumber: string;
  email: string | null;
  relationship: string | null;
  createdAt: string;
}

@Injectable()
export class ContactsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getContacts(userId: string): Promise<Contact[]> {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('contacts')
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false })
      .returns<Contact[]>();

    if (error) {
      throw dbException(error, 'Failed to fetch contacts');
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
      .single<Contact>();

    if (error) {
      throw dbException(error, 'Failed to create contact');
    }

    return data;
  }

  async deleteContact(userId: string, contactId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', contactId)
      .eq('userId', userId)
      .select('id')
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to delete contact');
    if (!data) throw new NotFoundException('Contact not found');

    return { message: 'Contact deleted successfully' };
  }
}
