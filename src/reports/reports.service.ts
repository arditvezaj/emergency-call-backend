import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { NotificationsService } from '../notifications/notifications.service';
import { dbException } from '../common/db-error';
import { paginate } from '../common/pagination';
import { Role } from '../common/enums/role.enum';
import {
  CreateReportDto,
  ReportSeverity,
  ReportStatus,
} from './dto/create-report.dto';
import {
  UpdateReportDto,
  UpdateReportLocationDto,
} from './dto/update-report.dto';
import {
  Report,
  ReportEvent,
  ReportEventType,
} from './interfaces/report.interface';
import { centerTypesFor, hasLocation, haversineKm } from './dispatch';

export interface Actor {
  id: string;
  role: Role;
}

const REPORTER_FIELDS = 'id, "fullName", email, "phoneNumber"';
const MEDICAL_FIELDS =
  '"dateOfBirth", height, weight, "bloodType", allergies, conditions, medications';
const CENTER_FIELDS =
  'id, "centerName", "centerType", "phoneNumber", "emergencyPhoneNumber", "locationAddress"';

const OPEN_STATUSES: string[] = [ReportStatus.Active, ReportStatus.InProgress];
const DB_PAGE_SIZE = 1000;

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  private get db() {
    return this.supabaseService.getClient();
  }

  // ---------------------------------------------------------------- reading

  async getReportsByUser(userId: string) {
    const { data, error } = await this.db
      .from('reports')
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false });

    if (error) throw dbException(error, 'Failed to fetch user reports');
    return data as Report[];
  }

  async getAllReports(filters: {
    page: number;
    limit: number;
    status?: string;
    emergencyType?: string;
    severity?: string;
    centerId?: string;
    unassigned?: boolean;
  }) {
    const { page, limit, from, to } = paginate(filters.page, filters.limit);

    let query = this.db
      .from('reports')
      .select('*', { count: 'exact' })
      .order('createdAt', { ascending: false })
      .range(from, to);

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.severity) query = query.eq('severity', filters.severity);
    if (filters.emergencyType)
      query = query.ilike('emergencyType', `%${filters.emergencyType}%`);
    if (filters.centerId) query = query.eq('centerId', filters.centerId);
    if (filters.unassigned) query = query.is('centerId', null);

    const { data, error, count } = await query;
    if (error) throw dbException(error, 'Failed to fetch reports');

    return {
      data: await this.withReporters(data as Report[]),
      total: count ?? 0,
      page,
      limit,
    };
  }

  /**
   * Full report with its timeline. Responders also get the reporter's contact
   * details and, only while the report is open, medical ID and emergency
   * contacts.
   */
  async getReportDetails(reportId: string, actor: Actor) {
    const report = await this.findAccessible(reportId, actor);
    const isStaff = actor.role !== Role.User;
    const isOpen = OPEN_STATUSES.includes(report.status);

    const [timeline, center, reporter, emergencyContacts] = await Promise.all([
      this.getTimeline(reportId),
      this.findUser(report.centerId, CENTER_FIELDS),
      isStaff
        ? this.findUser(
            report.userId,
            isOpen ? `${REPORTER_FIELDS}, ${MEDICAL_FIELDS}` : REPORTER_FIELDS,
          )
        : undefined,
      isStaff && isOpen ? this.getContacts(report.userId) : undefined,
    ]);

    return {
      ...report,
      center,
      timeline,
      ...(isStaff ? { reporter } : {}),
      ...(isStaff && isOpen ? { emergencyContacts } : {}),
    };
  }

  async getStats(actor: Actor, requestedDays = 7) {
    const days = Math.min(Math.max(Math.floor(requestedDays) || 7, 1), 90);
    const centerId = actor.role === Role.Center ? actor.id : undefined;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    const count = (column: string, values: string[]) => {
      let query = this.db
        .from('reports')
        .select('id', { count: 'exact', head: true })
        .in(column, values);
      if (centerId) query = query.eq('centerId', centerId);
      return query;
    };

    const statuses = Object.values(ReportStatus);
    const [recent, avgResponseMinutes, openCritical, ...counts] =
      await Promise.all([
        this.getReportsSince(since, centerId),
        this.getAverageResponseMinutes(since, centerId),
        count('severity', [ReportSeverity.Critical]).in(
          'status',
          OPEN_STATUSES,
        ),
        ...statuses.map((status) => count('status', [status])),
      ]);

    const failed = [openCritical, ...counts].find((result) => result.error);
    if (failed?.error) {
      throw dbException(failed.error, 'Failed to fetch statistics');
    }

    const byStatus = Object.fromEntries(
      statuses.map((status, i) => [status, counts[i].count ?? 0]),
    );
    const byType: Record<string, number> = {};
    const byDay = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const day = new Date(since);
      day.setUTCDate(day.getUTCDate() + i);
      byDay.set(day.toISOString().slice(0, 10), 0);
    }
    for (const { emergencyType, createdAt } of recent) {
      byType[emergencyType] = (byType[emergencyType] ?? 0) + 1;
      const day = new Date(createdAt).toISOString().slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }

    return {
      total: Object.values(byStatus).reduce((sum, n) => sum + n, 0),
      byStatus,
      openCritical: openCritical.count ?? 0,
      // The rest covers only the requested window
      days,
      byType,
      byDay: [...byDay].map(([date, reports]) => ({ date, count: reports })),
      avgResponseMinutes,
    };
  }

  // ---------------------------------------------------------------- writing

  async createEmergencyReport(
    userId: string,
    dto: CreateReportDto,
  ): Promise<Report> {
    const centerId = await this.resolveCenter(
      dto.latitude,
      dto.longitude,
      dto.emergencyType,
    );

    const row: Record<string, unknown> = {
      userId,
      ...(centerId ? { centerId } : {}),
      emergencyType: dto.emergencyType,
      latitude: dto.latitude,
      longitude: dto.longitude,
      locationAddress: dto.locationAddress,
      details: dto.details,
      status: ReportStatus.Active,
    };
    const optional = {
      ...(dto.severity ? { severity: dto.severity } : {}),
      ...(dto.locationAccuracy !== undefined
        ? { locationAccuracy: dto.locationAccuracy }
        : {}),
    };

    const insert = (values: Record<string, unknown>) =>
      this.db.from('reports').insert([values]).select().single<Report>();

    let { data, error } = await insert({ ...row, ...optional });

    // Unknown column: migration 002 has not been run. Saving the emergency
    // matters more than its optional fields.
    if (error?.code === 'PGRST204') {
      this.logger.error(`${error.message} - run supabase/migrations/002`);
      ({ data, error } = await insert(row));
    }
    if (error) throw dbException(error, 'Failed to create emergency report');

    const report = data as Report;
    // Not awaited, so it never delays the response; neither call throws
    void this.notificationsService.createForReport(report);
    void this.logEvent(report, userId, 'created', { toStatus: report.status });
    this.notificationsService.publishReport(report);

    return report;
  }

  async updateReport(
    reportId: string,
    dto: UpdateReportDto,
    actor: Actor,
  ): Promise<Report> {
    const current = await this.findAccessible(reportId, actor);

    const changes = {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.severity !== undefined ? { severity: dto.severity } : {}),
      ...(dto.note !== undefined ? { note: dto.note } : {}),
    };
    if (Object.keys(changes).length === 0) return current;

    if (current.status === (ReportStatus.Cancelled as string)) {
      throw new ConflictException('The reporter cancelled this report');
    }

    const report = await this.saveReport(current, changes);
    this.notificationsService.publishReport(report);

    if (report.status !== current.status) {
      void this.logEvent(report, actor.id, 'status_changed', {
        fromStatus: current.status,
        toStatus: report.status,
        note: dto.note,
      });
      void this.notificationsService.notifyReporter(
        report,
        { status: report.status },
        `Your ${report.emergencyType} report is now ${report.status}`,
        dto.note || `Status changed to ${report.status}`,
      );
    } else if (report.note && report.note !== current.note) {
      void this.notificationsService.notifyReporter(
        report,
        'message',
        `New message about your ${report.emergencyType} report`,
        report.note,
      );
    }
    return report;
  }

  async cancelReport(reportId: string, actor: Actor): Promise<Report> {
    const current = await this.findAccessible(reportId, actor);
    if (current.status !== (ReportStatus.Active as string)) {
      throw new ConflictException(
        'Only reports that nobody is handling yet can be cancelled. Please call the center.',
      );
    }

    const report = await this.saveReport(current, {
      status: ReportStatus.Cancelled,
    });
    this.notificationsService.publishReport(report);
    void this.logEvent(report, actor.id, 'cancelled', {
      fromStatus: current.status,
      toStatus: report.status,
    });
    if (report.centerId) {
      void this.notificationsService.notify(
        [report.centerId],
        report,
        `${report.emergencyType} report cancelled`,
        'The reporter cancelled this report',
      );
    }
    return report;
  }

  async updateLocation(
    reportId: string,
    dto: UpdateReportLocationDto,
    actor: Actor,
  ): Promise<Report> {
    if (!hasLocation(dto.latitude, dto.longitude)) {
      throw new BadRequestException('A real location is required');
    }
    const current = await this.findAccessible(reportId, actor);
    if (!OPEN_STATUSES.includes(current.status)) {
      throw new ConflictException('This report is already closed');
    }

    // Any open status will do: a center that starts on the report at this very
    // moment must not end the location sharing (the app stops on 409)
    const report = await this.saveReport(
      current,
      {
        latitude: dto.latitude,
        longitude: dto.longitude,
        ...(dto.locationAccuracy !== undefined
          ? { locationAccuracy: dto.locationAccuracy }
          : {}),
        ...(dto.locationAddress
          ? { locationAddress: dto.locationAddress }
          : {}),
      },
      OPEN_STATUSES,
    );
    void this.logEvent(report, actor.id, 'location_updated');

    // A report sent without a location could not be routed; do it now
    const assigned = report.centerId
      ? null
      : await this.dispatchUnassigned(report, actor.id);
    if (!assigned) this.notificationsService.publishReport(report);
    return assigned ?? report;
  }

  /**
   * Runs `remove`, which deletes a center, and hands its open reports to other
   * centers. Without this they would lose their center and nobody would know.
   */
  async withReportsMoved<T>(
    centerId: string,
    actorId: string | null,
    remove: () => Promise<T>,
  ): Promise<T> {
    const { data, error } = await this.db
      .from('reports')
      .select('*')
      .eq('centerId', centerId)
      .in('status', OPEN_STATUSES);
    if (error) throw dbException(error, 'Failed to delete center');

    const result = await remove();

    for (const report of data as Report[]) {
      const orphan = { ...report, centerId: null };
      if (await this.dispatchUnassigned(orphan, actorId)) continue;
      // No center left for it: admins get an alert and must assign it
      this.notificationsService.publishReport(orphan);
      await this.notificationsService.createForReport(orphan);
    }
    return result;
  }

  async assignReport(
    reportId: string,
    centerId: string,
    actor: Actor,
  ): Promise<Report> {
    const current = await this.findAccessible(reportId, actor);
    if (!OPEN_STATUSES.includes(current.status)) {
      throw new ConflictException('This report is already closed');
    }
    if (current.centerId === centerId) return current;

    const { data: center, error } = await this.db
      .from('users')
      .select('id')
      .eq('id', centerId)
      .eq('role', Role.Center)
      .eq('isActive', true)
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to look up center');
    if (!center) throw new NotFoundException('Active center not found');

    const report = await this.saveReport(current, { centerId });
    // The previous center also needs to know it lost the report
    this.notificationsService.publishReport(report, [current.centerId]);
    void this.logEvent(report, actor.id, 'assigned');
    void this.notificationsService.createForReport(report);
    return report;
  }

  async deleteReport(reportId: string): Promise<void> {
    const { data, error } = await this.db
      .from('reports')
      .delete()
      .eq('id', reportId)
      .select('id')
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to delete report');
    if (!data) throw new NotFoundException('Report not found');
  }

  // ---------------------------------------------------------------- helpers

  /** Users see their own reports, centers the ones assigned to them. */
  private async findAccessible(id: string, actor: Actor): Promise<Report> {
    let query = this.db.from('reports').select('*').eq('id', id);
    if (actor.role === Role.Center) query = query.eq('centerId', actor.id);
    else if (actor.role !== Role.Admin) query = query.eq('userId', actor.id);

    const { data, error } = await query.maybeSingle<Report>();
    if (error) throw dbException(error, 'Failed to fetch report');
    if (!data) throw new NotFoundException('Report not found');
    return data;
  }

  /**
   * Finds a center for an unassigned report and alerts it. Returns null when
   * there is none, or when somebody else assigned the report first.
   */
  private async dispatchUnassigned(report: Report, actorId: string | null) {
    const centerId = await this.resolveCenter(
      report.latitude,
      report.longitude,
      report.emergencyType,
    );
    if (!centerId) return null;

    const { data, error } = await this.db
      .from('reports')
      .update({ centerId, updatedAt: new Date().toISOString() })
      .eq('id', report.id)
      .is('centerId', null)
      .in('status', OPEN_STATUSES)
      .select()
      .maybeSingle<Report>();
    if (error) {
      this.logger.error(`Dispatch of ${report.id} failed: ${error.message}`);
      return null;
    }
    if (!data) return null;

    this.notificationsService.publishReport(data);
    void this.logEvent(data, actorId, 'assigned');
    void this.notificationsService.createForReport(data);
    return data;
  }

  /** Saves only if the status still allows what was decided. */
  private async saveReport(
    current: Report,
    changes: Record<string, unknown>,
    allowedStatuses: string[] = [current.status],
  ): Promise<Report> {
    const { data, error } = await this.db
      .from('reports')
      .update({ ...changes, updatedAt: new Date().toISOString() })
      .eq('id', current.id)
      .in('status', allowedStatuses)
      .select()
      .maybeSingle<Report>();

    if (error) throw dbException(error, 'Failed to update report');
    if (!data) {
      throw new ConflictException('The report just changed. Please reload.');
    }
    return data;
  }

  /**
   * Nearest active center that can handle the emergency, else
   * DEFAULT_CENTER_ID, else null. Never throws: an emergency must be saved even
   * when it cannot be routed, and admins are alerted about unassigned reports.
   */
  private async resolveCenter(
    lat: number,
    lon: number,
    emergencyType: string,
  ): Promise<string | null> {
    if (hasLocation(lat, lon)) {
      for (const type of centerTypesFor(emergencyType)) {
        const { data, error } = await this.db
          .from('users')
          .select('id, latitude, longitude')
          .eq('role', 'center')
          .eq('isActive', true)
          .eq('centerType', type);

        if (error) {
          this.logger.error(`Center lookup failed: ${error.message}`);
          return null;
        }

        const centers = data as {
          id: string;
          latitude: number | null;
          longitude: number | null;
        }[];
        // Centers without coordinates sort last instead of being skipped
        const nearest = centers
          .map((c) => ({
            id: c.id,
            km:
              c.latitude == null || c.longitude == null
                ? Infinity
                : haversineKm(lat, lon, c.latitude, c.longitude),
          }))
          .reduce<{
            id: string;
            km: number;
          } | null>((best, c) => (!best || c.km < best.km ? c : best), null);

        if (nearest) return nearest.id;
      }
    }

    const defaultId = this.configService.get<string>('DEFAULT_CENTER_ID');
    if (!defaultId) return null;

    const { data } = await this.db
      .from('users')
      .select('id')
      .eq('id', defaultId)
      .eq('role', 'center')
      .eq('isActive', true)
      .maybeSingle();
    if (!data) this.logger.error('DEFAULT_CENTER_ID is not an active center');
    return data ? defaultId : null;
  }

  private async withReporters(reports: Report[]) {
    const ids = [...new Set(reports.map((r) => r.userId).filter(Boolean))];
    if (ids.length === 0) return reports;

    const { data, error } = await this.db
      .from('users')
      .select(REPORTER_FIELDS)
      .in('id', ids);
    if (error) throw dbException(error, 'Failed to fetch reporters');

    const byId = new Map(
      (data as unknown as { id: string }[]).map((user) => [user.id, user]),
    );
    return reports.map((report) => ({
      ...report,
      reporter: byId.get(report.userId ?? '') ?? null,
    }));
  }

  private async findUser(id: string | null, fields: string) {
    if (!id) return null;
    const { data, error } = await this.db
      .from('users')
      .select(fields)
      .eq('id', id)
      .maybeSingle();
    if (error) throw dbException(error, 'Failed to fetch report');
    return data;
  }

  private async getContacts(userId: string | null) {
    if (!userId) return [];
    const { data, error } = await this.db
      .from('contacts')
      .select('name, "phoneNumber", relationship')
      .eq('userId', userId);
    if (error) throw dbException(error, 'Failed to fetch report');
    return data;
  }

  private async getTimeline(reportId: string): Promise<ReportEvent[]> {
    const { data, error } = await this.db
      .from('report_events')
      .select('type, "fromStatus", "toStatus", "centerId", note, "createdAt"')
      .eq('reportId', reportId)
      .order('createdAt', { ascending: true });

    // The timeline is extra information; never hide the report because of it
    if (error) {
      this.logger.error(`Timeline unavailable: ${error.message}`);
      return [];
    }
    return data as unknown as ReportEvent[];
  }

  private async logEvent(
    report: Report,
    actorId: string | null,
    type: ReportEventType,
    extra: { fromStatus?: string; toStatus?: string; note?: string } = {},
  ): Promise<void> {
    const { error } = await this.db.from('report_events').insert({
      reportId: report.id,
      actorId,
      centerId: report.centerId,
      type,
      ...extra,
    });
    if (error) {
      this.logger.error(
        `Failed to log "${type}" for report ${report.id}: ${error.message}`,
      );
    }
  }

  private async getReportsSince(since: Date, centerId?: string) {
    const rows: { emergencyType: string; createdAt: string }[] = [];
    for (let from = 0; ; from += DB_PAGE_SIZE) {
      let query = this.db
        .from('reports')
        .select('emergencyType, createdAt')
        .gte('createdAt', since.toISOString())
        .order('createdAt')
        .order('id')
        .range(from, from + DB_PAGE_SIZE - 1);
      if (centerId) query = query.eq('centerId', centerId);

      const { data, error } = await query;
      if (error) throw dbException(error, 'Failed to fetch statistics');
      rows.push(...(data as typeof rows));
      if (data.length < DB_PAGE_SIZE) return rows;
    }
  }

  /** Mean time from "created" to the first "In Progress", or null. */
  private async getAverageResponseMinutes(since: Date, centerId?: string) {
    const firstResponse = new Map<string, number>();
    for (let from = 0; ; from += DB_PAGE_SIZE) {
      let query = this.db
        .from('report_events')
        .select('reportId, createdAt, reports!inner(createdAt, centerId)')
        .eq('toStatus', ReportStatus.InProgress)
        .gte('reports.createdAt', since.toISOString())
        .order('createdAt')
        .order('id')
        .range(from, from + DB_PAGE_SIZE - 1);
      if (centerId) query = query.eq('reports.centerId', centerId);

      const { data, error } = await query;
      if (error) {
        this.logger.error(`Response times unavailable: ${error.message}`);
        return null;
      }

      const events = data as unknown as {
        reportId: string;
        createdAt: string;
        reports: { createdAt: string };
      }[];
      for (const event of events) {
        if (firstResponse.has(event.reportId)) continue;
        firstResponse.set(
          event.reportId,
          Date.parse(event.createdAt) - Date.parse(event.reports.createdAt),
        );
      }
      if (events.length < DB_PAGE_SIZE) break;
    }

    if (firstResponse.size === 0) return null;
    const total = [...firstResponse.values()].reduce((sum, ms) => sum + ms, 0);
    return Math.round((total / firstResponse.size / 60_000) * 10) / 10;
  }
}
