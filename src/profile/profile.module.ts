import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { ProfileController } from './profile.controller';
import { ReportsModule } from '../reports/reports.module';
import { SupabaseModule } from '../supabase/supabase.module';

@Module({
  imports: [SupabaseModule, ReportsModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
