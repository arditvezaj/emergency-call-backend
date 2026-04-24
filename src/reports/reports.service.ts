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
import { CenterType } from '../common/enums/center-type.enum';

const EMERGENCY_TYPE_TO_CENTER_TYPE: Record<string, CenterType> = {
  crash: CenterType.Police,
  'car crash': CenterType.Police,
  medical: CenterType.Ambulance,
  fire: CenterType.Fire,
  violence: CenterType.Police,
  rescue: CenterType.Fire,
  other: CenterType.Police,
  police: CenterType.Police,
  ambulance: CenterType.Ambulance,
  firefighters: CenterType.Fire,
  firefighter: CenterType.Fire,
  'fire fighters': CenterType.Fire,
};

function resolveCenterTypeForEmergency(emergencyType: string): CenterType | string {
  const normalized = emergencyType.trim().toLowerCase();
  return EMERGENCY_TYPE_TO_CENTER_TYPE[normalized] ?? normalized;
}

function haversineKm(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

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
    centerId?: string;
  }) {
    const supabase = this.supabaseService.getClient();
    const { page, limit, status, emergencyType, centerId } = filters;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('reports')
      .select('*', { count: 'exact' })
      .order('createdAt', { ascending: false })
      .range(from, to);

    if (status) query = query.eq('status', status);
    if (emergencyType) query = query.ilike('emergencyType', `%${emergencyType}%`);
    if (centerId) query = query.eq('centerId', centerId);

    const { data, error, count } = await query;

    if (error) {
      console.error('Supabase Fetch Error:', error);
      throw new InternalServerErrorException('Failed to fetch reports');
    }

    return { data, total: count ?? 0, page, limit };
  }

  private async resolveNearestCenter(
    lat: number,
    lon: number,
    emergencyType: string,
  ): Promise<string | null> {
    const supabase = this.supabaseService.getClient();
    const centerType = resolveCenterTypeForEmergency(emergencyType);

    const { data: centers, error } = await supabase
      .from('users')
      .select('id, latitude, longitude')
      .eq('role', 'center')
      .eq('isActive', true)
      .eq('centerType', centerType);

    if (error) {
      console.error('Supabase Center Lookup Error:', error);
      throw new InternalServerErrorException('Failed to resolve nearest center');
    }

    if (!centers || centers.length === 0) return null;

    let nearest: string | null = null;
    let minDist = Infinity;

    for (const c of centers as {
      id: string;
      latitude: number | null;
      longitude: number | null;
    }[]) {
      if (c.latitude == null || c.longitude == null) continue;
      const dist = haversineKm(lat, lon, c.latitude, c.longitude);
      if (dist < minDist) {
        minDist = dist;
        nearest = c.id;
      }
    }

    return nearest;
  }

  async createEmergencyReport(
    userId: string,
    createReportDto: CreateReportDto,
  ): Promise<Report> {
    const supabase = this.supabaseService.getClient();

    const centerId = await this.resolveNearestCenter(
      createReportDto.latitude,
      createReportDto.longitude,
      createReportDto.emergencyType,
    );

    const { data, error } = await supabase
      .from('reports')
      .insert([
        {
          userId,
          ...(centerId ? { centerId } : {}),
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
