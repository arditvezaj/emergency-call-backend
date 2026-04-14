import {
  Controller,
  Get,
  Post,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';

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

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new emergency report' })
  @ApiResponse({
    status: 201,
    description: 'Emergency report dispatched successfully',
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createReport(@Body() createReportDto: CreateReportDto) {
    const report =
      await this.reportsService.createEmergencyReport(createReportDto);
    return {
      success: true,
      message: 'Emergency report dispatched successfully',
      data: report,
    };
  }
}
