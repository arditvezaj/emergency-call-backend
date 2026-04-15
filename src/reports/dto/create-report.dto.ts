import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsEnum } from 'class-validator';

export enum ReportStatus {
  Active = 'Active',
  Resolved = 'Resolved',
}

export class CreateReportDto {
  @ApiProperty({ example: 'Fire' })
  @IsString()
  emergencyType!: string;

  @ApiProperty({ example: 41.3275 })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ example: 19.8187 })
  @IsNumber()
  longitude!: number;

  @ApiProperty({ example: '123 Main St, Springfield' })
  @IsString()
  locationAddress!: string;

  @ApiProperty({
    example: 'Large fire on the second floor of a residential building.',
  })
  @IsString()
  details!: string;

  @ApiPropertyOptional({ enum: ReportStatus, example: ReportStatus.Active })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: string;
}
