// src/supabase/supabase.service.ts
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private supabase!: SupabaseClient;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey = this.configService.get<string>(
      'SUPABASE_SERVICE_ROLE_KEY',
    );

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Supabase URL and Key must be provided in .env');
    }

    // With a public key the API only works while row level security is off,
    // which leaves every table open to anyone holding that key.
    if (supabaseKey.startsWith('sb_publishable_')) {
      new Logger(SupabaseService.name).warn(
        'SUPABASE_SERVICE_ROLE_KEY is a publishable key. Use a secret key (sb_secret_...) and run supabase/migrations/003_lock_down.sql.',
      );
    }

    // Initialize the client with the Service Role Key for backend admin access.
    // auth options are required for server-side use so the client never
    // overrides the service_role JWT with a user session, which would cause
    // Row Level Security to be enforced and block all queries.
    this.supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }) as SupabaseClient;
  }

  // Expose the client to be used by other services
  getClient(): SupabaseClient {
    return this.supabase;
  }
}
