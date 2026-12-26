import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { UpdateAdministrationProfileDto } from '../../users/dto/update-administration-profile.dto';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsNumber,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { NormalizeEmail } from '../../common/normalize-email';

export class EditProfileDto {
  @ApiPropertyOptional({ example: 'John Doe' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '+1 (555) 123-4567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '1990-05-15' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ example: 75 })
  @IsOptional()
  @IsNumber()
  weight?: number;

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsNumber()
  height?: number;

  @ApiPropertyOptional({ example: 'A+' })
  @IsOptional()
  @IsString()
  bloodType?: string;

  @ApiPropertyOptional({ example: ['Penicillin', 'Peanuts'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @ApiPropertyOptional({ example: 'Metformin 500mg' })
  @IsOptional()
  @IsString()
  medications?: string;

  @ApiPropertyOptional({ example: ['Asthma', 'Diabetes'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  conditions?: string[];

  @ApiPropertyOptional({
    example: 'https://example.com/photo.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  photoUri?: string | null;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'oldsecret123' })
  @IsString()
  currentPassword!: string;

  @ApiPropertyOptional({ example: 'secret123', minLength: 6 })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  newPassword!: string;
}

export class EditAdminProfileDto {
  @ApiPropertyOptional({ example: 'admin@example.com' })
  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'System Admin' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: '+1 (555) 123-4567' })
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/admin-photo.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  photoUri?: string | null;
}

/**
 * What a center may change about itself. Activation is an admin decision, and
 * passwords go through PATCH /profile/password (checks the current one).
 */
export class EditCenterProfileDto extends OmitType(
  UpdateAdministrationProfileDto,
  ['isActive', 'password'] as const,
) {}
