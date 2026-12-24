import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export enum ReportStatus {
  Active = 'Active',
  InProgress = 'In Progress',
  Resolved = 'Resolved',
  Cancelled = 'Cancelled',
}

export enum ReportSeverity {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical',
}

export class CreateReportDto {
  @ApiPropertyOptional({
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    description: 'Ignored: the nearest suitable center is assigned by the API',
  })
  @IsOptional()
  @IsUUID()
  centerId?: string;

  @ApiProperty({ example: 'Fire' })
  @IsString()
  emergencyType!: string;

  @ApiProperty({
    example: 41.3275,
    description: 'Send 0,0 only when the location is unknown',
  })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: 19.8187 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;

  @ApiPropertyOptional({
    example: 12.5,
    description: 'Radius of the GPS fix in meters',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  locationAccuracy?: number;

  @ApiProperty({ example: '123 Main St, Springfield' })
  @IsString()
  locationAddress!: string;

  @ApiProperty({
    example: 'Large fire on the second floor of a residential building.',
  })
  @IsString()
  details!: string;

  @ApiPropertyOptional({ enum: ReportSeverity, example: ReportSeverity.High })
  @IsOptional()
  @IsEnum(ReportSeverity)
  severity?: ReportSeverity;
}
