import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { Report } from '../reports/interfaces/report.interface';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  // Fire-and-forget — called from ReportsService after a report is saved.
  // Errors are logged but never bubble up to the HTTP response.
  async createForReport(report: Report): Promise<void> {
    const centerId =
      report.centerId ??
      this.configService.get<string>('DEFAULT_CENTER_ID');

    if (!centerId) {
      console.warn(
        '[Notifications] Skipped: no centerId on report and DEFAULT_CENTER_ID is not set.',
        report.id,
      );
      return;
    }

    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.from('notifications').insert({
      // Dual naming: camelCase for NestJS, snake_case for dashboard Realtime filter
      centerId,
      center_id: centerId,
      reportId: report.id,
      report_id: report.id,
      title: `New ${report.emergencyType} Report`,
      message: `${report.emergencyType} reported at ${report.locationAddress ?? 'unknown location'}`,
      isRead: false,
      is_read: false,
      createdAt: new Date().toISOString(),
    });

    if (error) {
      console.error('[Notifications] Failed to insert notification:', error.message);
    }
  }

  async getForCenter(centerId: string) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('notifications')
      .select('*, report:reports(*)')
      .eq('center_id', centerId)
      .order('createdAt', { ascending: false })
      .limit(20);

    if (error) {
      throw new InternalServerErrorException('Failed to fetch notifications');
    }

    return data;
  }

  async markAsRead(notificationId: string, centerId: string) {
    const supabase = this.supabaseService.getClient();

    // Verify ownership before updating
    const { data: existing, error: fetchError } = await supabase
      .from('notifications')
      .select('id')
      .eq('id', notificationId)
      .eq('center_id', centerId)
      .single();

    if (fetchError || !existing) {
      throw new NotFoundException('Notification not found');
    }

    const { error } = await supabase
      .from('notifications')
      .update({ isRead: true, is_read: true })
      .eq('id', notificationId);

    if (error) {
      throw new InternalServerErrorException('Failed to mark notification as read');
    }

    return { message: 'Notification marked as read' };
  }
}
