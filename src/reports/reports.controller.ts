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
import { CreateReportDto } from './dto/create-report.dto';
import { UpdateReportDto } from './dto/update-report.dto';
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
  @ApiOperation({ summary: 'Get all emergency reports with pagination and filters' })
  @ApiResponse({ status: 200, description: 'Returns paginated list of reports and total count' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — center or admin role required' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'status', required: false, enum: ['Active', 'Resolved'] })
  @ApiQuery({ name: 'emergencyType', required: false, example: 'Fire' })
  async getReports(
    @Request() req: { user: Omit<User, 'password'> },
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('status') status?: string,
    @Query('emergencyType') emergencyType?: string,
  ) {
    const result = await this.reportsService.getAllReports({
      page: Number(page),
      limit: Number(limit),
      status,
      emergencyType,
      centerId: req.user.role === Role.Center ? req.user.id : undefined,
    });
    return { success: true, ...result };
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get reports for the logged-in user' })
  @ApiResponse({ status: 200, description: 'Returns reports for the current user' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyReports(@Request() req: { user: Omit<User, 'password'> }) {
    const reports = await this.reportsService.getReportsByUser(req.user.id);
    return { success: true, data: reports };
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
    @Param('id') id: string,
    @Body() dto: UpdateReportDto,
  ) {
    const report = await this.reportsService.updateReport(id, dto);
    return { success: true, data: report };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a report (admin only)' })
  @ApiResponse({ status: 200, description: 'Report deleted' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  async deleteReport(@Param('id') id: string) {
    await this.reportsService.deleteReport(id);
    return { success: true, message: 'Report deleted successfully' };
  }
}
