import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { NormalizeEmail } from '../../common/normalize-email';
import { CenterType } from '../../common/enums/center-type.enum';

export class CreateAdministrationDto {
  @ApiProperty({ example: 'admin@cityfire.com' })
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'secret123', minLength: 6 })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiProperty({ example: 'City Fire Station No. 1' })
  @IsString()
  centerName!: string;

  @ApiProperty({ enum: CenterType, example: CenterType.Fire })
  @IsEnum(CenterType)
  centerType!: CenterType;

  @ApiProperty({ example: '123 Main St, Springfield' })
  @IsString()
  locationAddress!: string;

  @ApiProperty({ example: 41.3275 })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ example: 19.8187 })
  @IsNumber()
  longitude!: number;

  @ApiProperty({ example: '+355691234567' })
  @IsString()
  phoneNumber!: string;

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

  @ApiPropertyOptional({ example: 'https://example.com/center-photo.jpg' })
  @IsOptional()
  @IsString()
  photoUri?: string;

  @ApiPropertyOptional({ example: 'https://example.com/logo.png' })
  @IsOptional()
  @IsString()
  logoUri?: string;
}
