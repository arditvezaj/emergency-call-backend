import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { SupabaseService } from '../supabase/supabase.service';
import { Role } from '../common/enums/role.enum';
import { dbException } from '../common/db-error';
import { paginate } from '../common/pagination';
import { ReportsService } from '../reports/reports.service';
import { ReportStatus } from '../reports/dto/create-report.dto';
import { UpdateProfileDto } from '../users/dto/update-profile.dto';
import { UpdateAdministrationProfileDto } from '../users/dto/update-administration-profile.dto';

const PUBLIC_USER_FIELDS = [
  'id',
  'email',
  'role',
  'createdAt',
  'fullName',
  'phoneNumber',
  'dateOfBirth',
  'height',
  'weight',
  'photoUri',
  'bloodType',
  'allergies',
  'conditions',
  'medications',
  'centerName',
  'centerType',
  'locationAddress',
  'latitude',
  'longitude',
  'emergencyPhoneNumber',
  'operatingHours',
  'coverageArea',
  'description',
  'logoUri',
  'isActive',
].join(', ');

@Injectable()
export class AdminService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly reportsService: ReportsService,
  ) {}

  async getStats() {
    const supabase = this.supabaseService.getClient();
    const statuses = Object.values(ReportStatus);

    // Count in the database: fetched rows are capped (1000 by default), which
    // would silently undercount.
    const countUsers = (role: Role) =>
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', role);

    const [users, centers, reports, ...byStatus] = await Promise.all([
      countUsers(Role.User),
      countUsers(Role.Center),
      supabase.from('reports').select('id', { count: 'exact', head: true }),
      ...statuses.map((status) =>
        supabase
          .from('reports')
          .select('id', { count: 'exact', head: true })
          .eq('status', status),
      ),
    ]);

    const failed = [users, centers, reports, ...byStatus].find((r) => r.error);
    if (failed?.error) {
      throw dbException(failed.error, 'Failed to fetch statistics');
    }

    return {
      totalUsers: users.count ?? 0,
      totalCenters: centers.count ?? 0,
      totalReports: reports.count ?? 0,
      reportsByStatus: Object.fromEntries(
        statuses.map((status, i) => [status, byStatus[i].count ?? 0]),
      ),
    };
  }

  async getAllUsers(rawPage: number, rawLimit: number) {
    const supabase = this.supabaseService.getClient();
    const { page, limit, from, to } = paginate(rawPage, rawLimit, 20);

    const { data, error, count } = await supabase
      .from('users')
      .select(
        'id, email, role, "fullName", "phoneNumber", "createdAt", "isActive", "photoUri"',
        { count: 'exact' },
      )
      .eq('role', 'user')
      .order('"createdAt"', { ascending: false })
      .range(from, to);

    if (error) throw dbException(error, 'Failed to fetch users');
    return { data, total: count ?? 0, page, limit };
  }

  async getAllCenters(rawPage: number, rawLimit: number) {
    const supabase = this.supabaseService.getClient();
    const { page, limit, from, to } = paginate(rawPage, rawLimit, 20);

    const { data, error, count } = await supabase
      .from('users')
      .select(
        'id, email, role, "centerName", "centerType", "locationAddress", latitude, longitude, "isActive", "createdAt", "phoneNumber", "emergencyPhoneNumber", "photoUri", "logoUri"',
        { count: 'exact' },
      )
      .eq('role', 'center')
      .order('"createdAt"', { ascending: false })
      .range(from, to);

    if (error) throw dbException(error, 'Failed to fetch centers');
    return { data, total: count ?? 0, page, limit };
  }

  async setCenterActive(centerId: string, isActive: boolean) {
    const supabase = this.supabaseService.getClient();

    const { data, error } = await supabase
      .from('users')
      .update({ isActive })
      .eq('id', centerId)
      .eq('role', 'center')
      .select('id, "centerName", "isActive"')
      .maybeSingle();

    if (error) throw dbException(error, 'Failed to update center');
    if (!data) throw new NotFoundException('Center not found');
    return data;
  }

  async updateUser(userId: string, dto: UpdateProfileDto) {
    return this.updateUserByRole(userId, Role.User, dto, 'User not found');
  }

  async updateCenter(centerId: string, dto: UpdateAdministrationProfileDto) {
    return this.updateUserByRole(
      centerId,
      Role.Center,
      dto,
      'Center not found',
    );
  }

  deleteUser(userId: string) {
    return this.deleteByRole(userId, Role.User, 'User');
  }

  deleteCenter(centerId: string, adminId: string) {
    return this.reportsService.withReportsMoved(centerId, adminId, () =>
      this.deleteByRole(centerId, Role.Center, 'Center'),
    );
  }

  async getAllReports(filters: {
    page: number;
    limit: number;
    status?: string;
    centerId?: string;
  }) {
    const supabase = this.supabaseService.getClient();
    const { status, centerId } = filters;
    const { page, limit, from, to } = paginate(filters.page, filters.limit, 20);

    let query = supabase
      .from('reports')
      .select('*', { count: 'exact' })
      .order('"createdAt"', { ascending: false })
      .range(from, to);

    if (status) query = query.eq('status', status);
    if (centerId) query = query.eq('centerId', centerId);

    const { data, error, count } = await query;
    if (error) throw dbException(error, 'Failed to fetch reports');
    return { data, total: count ?? 0, page, limit };
  }

  async deleteReport(reportId: string) {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('reports')
      .delete()
      .eq('id', reportId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw dbException(error, 'Failed to delete report');
    }

    if (!data) {
      throw new NotFoundException('Report not found');
    }

    return { success: true, message: 'Report deleted successfully' };
  }

  private async deleteByRole(
    id: string,
    role: Role.User | Role.Center,
    label: string,
  ) {
    const { data, error } = await this.supabaseService
      .getClient()
      .from('users')
      .delete()
      .eq('id', id)
      .eq('role', role)
      .select('id')
      .maybeSingle();

    if (error) throw dbException(error, `Failed to delete ${role}`);
    if (!data) throw new NotFoundException(`${label} not found`);
    return { message: `${label} deleted successfully` };
  }

  private async updateUserByRole(
    id: string,
    role: Role.User | Role.Center,
    dto: UpdateProfileDto | UpdateAdministrationProfileDto,
    notFoundMessage: string,
  ) {
    const updates: Partial<Record<string, unknown>> = { ...dto };

    if (Object.keys(updates).length === 0) {
      throw new BadRequestException('No update fields provided');
    }

    if (dto.password) {
      updates.password = await bcrypt.hash(dto.password, 10);
    }

    const { data, error } = await this.supabaseService
      .getClient()
      .from('users')
      .update(updates)
      .eq('id', id)
      .eq('role', role)
      .select(PUBLIC_USER_FIELDS)
      .maybeSingle();

    if (error?.code === '23505') {
      throw new ConflictException('Email already in use');
    }

    if (error) {
      throw dbException(error, 'Failed to update account');
    }

    if (!data) {
      throw new NotFoundException(notFoundMessage);
    }

    return data;
  }
}
