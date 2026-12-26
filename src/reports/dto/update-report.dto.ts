import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ReportSeverity, ReportStatus } from './create-report.dto';

// Cancelling is reserved for the reporter: PATCH /reports/:id/cancel
export const STAFF_STATUSES = [
  ReportStatus.Active,
  ReportStatus.InProgress,
  ReportStatus.Resolved,
];

export class UpdateReportDto {
  @ApiPropertyOptional({ enum: STAFF_STATUSES, example: ReportStatus.Resolved })
  @IsOptional()
  @IsIn(STAFF_STATUSES)
  status?: ReportStatus;

  @ApiPropertyOptional({ enum: ReportSeverity, example: ReportSeverity.High })
  @IsOptional()
  @IsEnum(ReportSeverity)
  severity?: ReportSeverity;

  @ApiPropertyOptional({
    example: 'Units dispatched, situation under control.',
    description: 'Visible to the person who sent the report',
  })
  @IsOptional()
  @IsString()
  note?: string;
}

export class AssignReportDto {
  @ApiProperty({ example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11' })
  @IsUUID()
  centerId!: string;
}

export class UpdateReportLocationDto {
  @ApiProperty({ example: 41.3275 })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: 19.8187 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;

  @ApiPropertyOptional({ example: 12.5, description: 'Radius in meters' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  locationAccuracy?: number;

  @ApiPropertyOptional({ example: '123 Main St, Springfield' })
  @IsOptional()
  @IsString()
  locationAddress?: string;
}
