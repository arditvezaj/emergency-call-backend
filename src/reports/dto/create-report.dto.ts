// src/reports/dto/create-report.dto.ts
import { IsString, IsNumber, IsOptional, IsUUID } from 'class-validator';

export enum ReportStatus {
  Active = 'Active',
  Resolved = 'Resolved',
}

export class CreateReportDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsString()
  emergencyType: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsString()
  locationAddress: string;

  @IsString()
  details: string;

  @IsOptional()
  @IsString()
  status?: string;
}
