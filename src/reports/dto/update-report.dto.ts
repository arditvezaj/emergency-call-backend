import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ReportStatus } from './create-report.dto';

export class UpdateReportDto {
  @ApiPropertyOptional({ enum: ReportStatus, example: ReportStatus.Resolved })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @ApiPropertyOptional({ example: 'Units dispatched, situation under control.' })
  @IsOptional()
  @IsString()
  note?: string;
}
