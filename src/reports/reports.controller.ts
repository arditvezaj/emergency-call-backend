// src/reports/reports.controller.ts
import { Controller, Get, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { CreateReportDto } from './dto/create-report.dto';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  async getReports() {
    const reports = await this.reportsService.getAllReports();
    return {
      success: true,
      data: reports,
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createReport(@Body() createReportDto: CreateReportDto) {
    // The ValidationPipe automatically validates the incoming JSON against CreateReportDto
    const report = await this.reportsService.createEmergencyReport(createReportDto);
    
    return {
      success: true,
      message: 'Emergency report dispatched successfully',
      data: report,
    };
  }
}