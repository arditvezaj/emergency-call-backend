import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { NormalizeEmail } from '../../common/normalize-email';
import { CenterType } from '../../common/enums/center-type.enum';

export class UpdateAdministrationProfileDto {
  @ApiPropertyOptional({ example: 'admin@cityfire.com' })
  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'newpassword', minLength: 6 })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({ example: 'City Fire Station No. 1' })
  @IsOptional()
  @IsString()
  centerName?: string;

  @ApiPropertyOptional({ enum: CenterType, example: CenterType.Fire })
  @IsOptional()
  @IsEnum(CenterType)
  centerType?: CenterType;

  @ApiPropertyOptional({ example: '123 Main St, Springfield' })
  @IsOptional()
  @IsString()
  locationAddress?: string;

  @ApiPropertyOptional({ example: 41.3275 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 19.8187 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional({ example: '+355691234567' })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({ example: '112' })
  @IsOptional()
  @IsString()
  emergencyPhoneNumber?: string;

  @ApiPropertyOptional({ example: '24/7' })
  @IsOptional()
  @IsString()
  operatingHours?: string;

  @ApiPropertyOptional({ example: 'Downtown and surrounding 10km radius' })
  @IsOptional()
  @IsString()
  coverageArea?: string;

  @ApiPropertyOptional({
    example: 'Primary fire response unit for the city center.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/center-photo.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  photoUri?: string | null;

  @ApiPropertyOptional({
    example: 'https://example.com/logo.png',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  logoUri?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
