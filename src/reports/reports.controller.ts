import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Request,
  UseGuards,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import {
  CreateReportDto,
  ReportSeverity,
  ReportStatus,
} from './dto/create-report.dto';
import {
  AssignReportDto,
  UpdateReportDto,
  UpdateReportLocationDto,
} from './dto/update-report.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/users.service';

@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Center, Role.Admin)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get all emergency reports with pagination and filters',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns paginated list of reports and total count',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — center or admin role required',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'status', required: false, enum: ReportStatus })
  @ApiQuery({ name: 'severity', required: false, enum: ReportSeverity })
  @ApiQuery({
    name: 'unassigned',
    required: false,
    enum: ['true'],
    description: 'Admins only',
  })
  @ApiQuery({ name: 'emergencyType', required: false, example: 'Fire' })
  async getReports(
    @Request() req: { user: Omit<User, 'password'> },
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('status') status?: string,
    @Query('emergencyType') emergencyType?: string,
    @Query('severity') severity?: string,
    @Query('unassigned') unassigned?: string,
  ) {
    const result = await this.reportsService.getAllReports({
      page: Number(page),
      limit: Number(limit),
      status,
      emergencyType,
      severity,
      unassigned: unassigned === 'true',
      centerId: req.user.role === Role.Center ? req.user.id : undefined,
    });
    return { success: true, ...result };
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get reports for the logged-in user' })
  @ApiResponse({
    status: 200,
    description: 'Returns reports for the current user',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyReports(@Request() req: { user: Omit<User, 'password'> }) {
    const reports = await this.reportsService.getReportsByUser(req.user.id);
    return { success: true, data: reports };
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Center, Role.Admin)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Dashboard statistics (own reports for centers, all for admins)',
  })
  @ApiQuery({ name: 'days', required: false, example: 7 })
  async getStats(
    @Request() req: { user: Omit<User, 'password'> },
    @Query('days') days = '7',
  ) {
    const data = await this.reportsService.getStats(req.user, Number(days));
    return { success: true, data };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Get one report with its center and timeline',
    description:
      'Centers and admins also get the reporter and, while the report is open, their medical ID and emergency contacts.',
  })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async getReport(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.reportsService.getReportDetails(id, req.user);
    return { success: true, data };
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new emergency report' })
  @ApiResponse({
    status: 201,
    description: 'Emergency report dispatched successfully',
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createReport(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() createReportDto: CreateReportDto,
  ) {
    const report = await this.reportsService.createEmergencyReport(
      req.user.id,
      createReportDto,
    );
    return {
      success: true,
      message: 'Emergency report dispatched successfully',
      data: report,
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Center, Role.Admin)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update report status and/or add a note' })
  @ApiResponse({ status: 200, description: 'Report updated' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async updateReport(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportDto,
  ) {
    const data = await this.reportsService.updateReport(id, dto, req.user);
    return { success: true, data };
  }

  @Patch(':id/assign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Assign or move a report to a center (admin only)' })
  @ApiResponse({ status: 404, description: 'Report or center not found' })
  async assignReport(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { centerId }: AssignReportDto,
  ) {
    const data = await this.reportsService.assignReport(id, centerId, req.user);
    return { success: true, data };
  }

  @Patch(':id/location')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.User)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Send a newer or more precise location' })
  @ApiResponse({ status: 409, description: 'Report already closed' })
  async updateLocation(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportLocationDto,
  ) {
    const data = await this.reportsService.updateLocation(id, dto, req.user);
    return { success: true, data };
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.User)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Cancel own report (false alarm) while Active' })
  @ApiResponse({ status: 409, description: 'Report is already being handled' })
  async cancelReport(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.reportsService.cancelReport(id, req.user);
    return { success: true, data };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a report (admin only)' })
  @ApiResponse({ status: 200, description: 'Report deleted' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async deleteReport(@Param('id', ParseUUIDPipe) id: string) {
    await this.reportsService.deleteReport(id);
    return { success: true, message: 'Report deleted successfully' };
  }
}
