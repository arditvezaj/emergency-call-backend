import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseModule } from './supabase/supabase.module';
import { ConfigModule } from '@nestjs/config';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [SupabaseModule, ConfigModule.forRoot(), ReportsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
