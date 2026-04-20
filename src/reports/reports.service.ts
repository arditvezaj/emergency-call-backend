import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateReportDto, ReportStatus } from './dto/create-report.dto';
import { UpdateReportDto } from './dto/update-report.dto';
import { Report } from './interfaces/report.interface';

@Injectable()
export class ReportsService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly notificationsService: NotificationsService,
  ) {}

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

  async getAllReports(filters: {
    page: number;
    limit: number;
    status?: string;
    emergencyType?: string;
  }) {
    const supabase = this.supabaseService.getClient();
    const { page, limit, status, emergencyType } = filters;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('reports')
      .select('*', { count: 'exact' })
      .order('createdAt', { ascending: false })
      .range(from, to);

    if (status) query = query.eq('status', status);
    if (emergencyType) query = query.ilike('emergencyType', `%${emergencyType}%`);

    const { data, error, count } = await query;

    if (error) {
      console.error('Supabase Fetch Error:', error);
      throw new InternalServerErrorException('Failed to fetch reports');
    }

    return { data, total: count ?? 0, page, limit };
  }

  async createEmergencyReport(
    userId: string,
    createReportDto: CreateReportDto,
  ): Promise<Report> {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('reports')
      .insert([
        {
          userId,
          ...(createReportDto.centerId ? { centerId: createReportDto.centerId } : {}),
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

    const report = data as Report;

    // Fire-and-forget: do not await so it never adds latency to the response
    void this.notificationsService.createForReport(report);

    return report;
  }

  async updateReport(reportId: string, dto: UpdateReportDto): Promise<Report> {
    const supabase = this.supabaseService.getClient();

    const updates: Record<string, unknown> = {};
    if (dto.status !== undefined) updates.status = dto.status;
    if (dto.note !== undefined) updates.note = dto.note;
    updates.updatedAt = new Date().toISOString();

    // updatedAt is always added so check before it was appended
    if (Object.keys(updates).length === 1) {
      // Nothing to update — fetch and return the existing report
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .eq('id', reportId)
        .single();

      if (error || !data) throw new NotFoundException('Report not found');
      return data as Report;
    }

    const { data, error } = await supabase
      .from('reports')
      .update(updates)
      .eq('id', reportId)
      .select()
      .single();

    if (error) {
      console.error('[Reports] Update error:', error.message);
      throw new InternalServerErrorException(error.message);
    }

    if (!data) throw new NotFoundException('Report not found');

    return data as Report;
  }

  async deleteReport(reportId: string): Promise<void> {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', reportId);

    if (error) {
      throw new InternalServerErrorException('Failed to delete report');
    }
  }
}
