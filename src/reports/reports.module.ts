// src/reports/reports.module.ts
import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { SupabaseModule } from '../supabase/supabase.module'; // Import this

@Module({
  imports: [SupabaseModule], // Add to imports array
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
