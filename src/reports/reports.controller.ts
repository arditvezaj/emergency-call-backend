import {
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/users.service';

@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all emergency reports' })
  @ApiResponse({ status: 200, description: 'Returns list of all reports' })
  async getReports() {
    const reports = await this.reportsService.getAllReports();
    return { success: true, data: reports };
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
}
