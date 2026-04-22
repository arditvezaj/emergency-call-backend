import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { SupabaseService } from '../supabase/supabase.service';
import { Role } from '../common/enums/role.enum';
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
  constructor(private readonly supabaseService: SupabaseService) {}

  async getStats() {
    const supabase = this.supabaseService.getClient();

    const [usersRes, centersRes, reportsRes] = await Promise.all([
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'user'),
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'center'),
      supabase.from('reports').select('id, status', { count: 'exact' }),
    ]);

    const reports = (reportsRes.data ?? []) as { status: string }[];
    const byStatus = reports.reduce<Record<string, number>>((acc, r) => {
      acc[r.status] = (acc[r.status] ?? 0) + 1;
      return acc;
    }, {});

    return {
      totalUsers: usersRes.count ?? 0,
      totalCenters: centersRes.count ?? 0,
      totalReports: reportsRes.count ?? 0,
      reportsByStatus: byStatus,
    };
  }

  async getAllUsers(page: number, limit: number) {
    const supabase = this.supabaseService.getClient();
    const from = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from('users')
      .select(
        'id, email, role, "fullName", "phoneNumber", "createdAt", "isActive", "photoUri"',
        { count: 'exact' },
      )
      .eq('role', 'user')
      .order('"createdAt"', { ascending: false })
      .range(from, from + limit - 1);

    if (error) throw new InternalServerErrorException('Failed to fetch users');
    return { data, total: count ?? 0, page, limit };
  }

  async getAllCenters(page: number, limit: number) {
    const supabase = this.supabaseService.getClient();
    const from = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from('users')
      .select(
        'id, email, role, "centerName", "centerType", "locationAddress", latitude, longitude, "isActive", "createdAt", "phoneNumber", "photoUri", "logoUri"',
        { count: 'exact' },
      )
      .eq('role', 'center')
      .order('"createdAt"', { ascending: false })
      .range(from, from + limit - 1);

    if (error)
      throw new InternalServerErrorException('Failed to fetch centers');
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
      .single();

    if (error) throw new InternalServerErrorException(error.message);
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

  async deleteUser(userId: string) {
    const supabase = this.supabaseService.getClient();

    const { error } = await supabase.from('users').delete().eq('id', userId);
    if (error) throw new InternalServerErrorException('Failed to delete user');
    return { message: 'User deleted successfully' };
  }

  async getAllReports(filters: {
    page: number;
    limit: number;
    status?: string;
    centerId?: string;
  }) {
    const supabase = this.supabaseService.getClient();
    const { page, limit, status, centerId } = filters;
    const from = (page - 1) * limit;

    let query = supabase
      .from('reports')
      .select('*', { count: 'exact' })
      .order('"createdAt"', { ascending: false })
      .range(from, from + limit - 1);

    if (status) query = query.eq('status', status);
    if (centerId) query = query.eq('"centerId"', centerId);

    const { data, error, count } = await query;
    if (error)
      throw new InternalServerErrorException('Failed to fetch reports');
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
      throw new InternalServerErrorException('Failed to delete report');
    }

    if (!data) {
      throw new NotFoundException('Report not found');
    }

    return { success: true, message: 'Report deleted successfully' };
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
      throw new InternalServerErrorException(error.message);
    }

    if (!data) {
      throw new NotFoundException(notFoundMessage);
    }

    return data;
  }
}
