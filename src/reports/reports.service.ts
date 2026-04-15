import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateReportDto, ReportStatus } from './dto/create-report.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getReportsByUser(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false });

    if (error) {
      console.error('Supabase Fetch Error:', error);
      throw new InternalServerErrorException('Failed to fetch user reports');
    }

    return data;
  }

  async getAllReports() {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .order('createdAt', { ascending: false });

    if (error) {
      console.error('Supabase Fetch Error:', error);
      throw new InternalServerErrorException('Failed to fetch reports');
    }

    return data;
  }

  async createEmergencyReport(userId: string, createReportDto: CreateReportDto) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('reports')
      .insert([
        {
          userId,
          emergencyType: createReportDto.emergencyType,
          latitude: createReportDto.latitude,
          longitude: createReportDto.longitude,
          locationAddress: createReportDto.locationAddress,
          details: createReportDto.details,
          status: createReportDto.status ?? ReportStatus.Active,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Supabase Insert Error:', error);
      throw new InternalServerErrorException('Failed to create emergency report');
    }

    return data;
  }
}
