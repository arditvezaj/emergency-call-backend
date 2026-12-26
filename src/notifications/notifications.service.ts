import {
  Injectable,
  Logger,
  MessageEvent,
  NotFoundException,
} from '@nestjs/common';
import {
  Observable,
  Subject,
  filter,
  interval,
  map,
  merge,
  takeUntil,
  timer,
} from 'rxjs';
import { SupabaseService } from '../supabase/supabase.service';
import { dbException } from '../common/db-error';
import { Role } from '../common/enums/role.enum';
import { Report } from '../reports/interfaces/report.interface';
import { PushService } from '../push/push.service';
import { PushEvent } from '../push/push-messages';

const REPORTER_FIELDS = 'id, "fullName", email, "phoneNumber"';

interface Reporter {
  id: string;
  fullName: string | null;
  email: string | null;
  phoneNumber: string | null;
}

const HEARTBEAT_MS = 25_000;
// Streams end after an hour so clients reconnect and are authenticated again
const MAX_STREAM_MS = 60 * 60_000;

interface LiveEvent {
  type: 'notification' | 'report';
  /** User ids; admins additionally receive every `report` event. */
  recipients: string[];
  data: object;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  // In-process only: running several API instances needs a shared bus
  private readonly live = new Subject<LiveEvent>();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly pushService: PushService,
  ) {}

  /** Alerts the assigned center or, when nobody is assigned, every admin. */
  async createForReport(report: Report): Promise<void> {
    const [recipients, reporters] = await Promise.all([
      report.centerId ? [report.centerId] : this.getAdminIds(),
      this.getReporters([report.userId]),
    ]);

    await this.notify(
      recipients,
      // The alert shows the phone number, so nobody has to open the report first
      { ...report, reporter: reporters.get(report.userId ?? '') ?? null },
      report.centerId
        ? `New ${report.emergencyType} Report`
        : `UNASSIGNED ${report.emergencyType} Report`,
      `${report.emergencyType} reported at ${report.locationAddress || 'unknown location'}`,
    );
  }

  /** Tells the person who sent the report that something changed. */
  async notifyReporter(
    report: Report,
    event: PushEvent,
    title: string,
    message: string,
  ) {
    if (!report.userId) return;
    await Promise.all([
      this.notify([report.userId], report, title, message),
      this.pushService.sendReportUpdate(report.userId, report.id, event),
    ]);
  }

  // Never throws: a failed notification must not fail the report itself.
  async notify(
    recipients: string[],
    report: Report & { reporter?: Reporter | null },
    title: string,
    message: string,
  ): Promise<void> {
    if (recipients.length === 0) {
      this.logger.error(`Nobody to notify about report ${report.id}`);
      return;
    }

    // Column naming is historical: centerId/center_id hold the recipient's user
    // id. Both spellings are written because the dashboard reads snake_case.
    const { data, error } = await this.supabaseService
      .getClient()
      .from('notifications')
      .insert(
        recipients.map((id) => ({
          centerId: id,
          center_id: id,
          reportId: report.id,
          report_id: report.id,
          title,
          message,
          isRead: false,
          is_read: false,
        })),
      )
      .select();

    if (error) {
      this.logger.error(
        `Failed to notify about report ${report.id}: ${error.message}`,
      );
      return;
    }

    for (const row of data as { center_id: string }[]) {
      this.live.next({
        type: 'notification',
        recipients: [row.center_id],
        data: { ...row, report },
      });
    }
  }

  /** Pushes the current state of a report to connected clients. */
  publishReport(report: Report, alsoTo: (string | null)[] = []) {
    this.live.next({
      type: 'report',
      recipients: [report.centerId, report.userId, ...alsoTo].filter(
        (id): id is string => !!id,
      ),
      data: report,
    });
  }

  stream(userId: string, role: Role): Observable<MessageEvent> {
    const events = this.live.pipe(
      filter(
        (event) =>
          event.recipients.includes(userId) ||
          (event.type === 'report' && role === Role.Admin),
      ),
      map((event) => ({ type: event.type, data: event.data })),
    );
    const heartbeat = interval(HEARTBEAT_MS).pipe(
      map(() => ({ type: 'ping', data: {} })),
    );
    return merge(events, heartbeat).pipe(takeUntil(timer(MAX_STREAM_MS)));
  }

  async getForRecipient(userId: string, role: Role) {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('notifications')
      .select('*, report:reports(*)')
      .eq('center_id', userId)
      .order('createdAt', { ascending: false })
      .limit(20);

    if (error) throw dbException(error, 'Failed to fetch notifications');
    const rows = data as unknown as { report: Report | null }[];
    if (role === Role.User) return rows;

    const reporters = await this.getReporters(
      rows.map(({ report }) => report?.userId ?? null),
    );
    return rows.map((row) => ({
      ...row,
      report: row.report && {
        ...row.report,
        reporter: reporters.get(row.report.userId ?? '') ?? null,
      },
    }));
  }

  async getUnreadCount(userId: string) {
    const { count, error } = await this.supabaseService
      .getClient()
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('center_id', userId)
      .eq('is_read', false);

    if (error) throw dbException(error, 'Failed to count notifications');
    return count ?? 0;
  }

  async markAsRead(notificationId: string, userId: string) {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('notifications')
      .update({ isRead: true, is_read: true })
      .eq('id', notificationId)
      .eq('center_id', userId)
      .select('id')
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to mark notification as read');
    if (!data) throw new NotFoundException('Notification not found');
    return { message: 'Notification marked as read' };
  }

  async markAllAsRead(userId: string) {
    const { error } = await this.supabaseService
      .getClient()
      .from('notifications')
      .update({ isRead: true, is_read: true })
      .eq('center_id', userId)
      .eq('is_read', false);

    if (error) throw dbException(error, 'Failed to mark notifications as read');
    return { message: 'All notifications marked as read' };
  }

  /** Never throws: an alert without a phone number is better than none. */
  private async getReporters(userIds: (string | null)[]) {
    const ids = [...new Set(userIds.filter((id): id is string => !!id))];
    if (ids.length === 0) return new Map<string, Reporter>();

    const { data, error } = await this.supabaseService
      .getClient()
      .from('users')
      .select(REPORTER_FIELDS)
      .in('id', ids);
    if (error) {
      this.logger.error(`Failed to look up reporters: ${error.message}`);
      return new Map<string, Reporter>();
    }
    return new Map(
      (data as unknown as Reporter[]).map((user) => [user.id, user]),
    );
  }

  private async getAdminIds(): Promise<string[]> {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('users')
      .select('id')
      .eq('role', Role.Admin);

    if (error) {
      this.logger.error(`Failed to look up admins: ${error.message}`);
      return [];
    }
    return (data as { id: string }[]).map(({ id }) => id);
  }
}
