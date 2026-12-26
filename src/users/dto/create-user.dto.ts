import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsString, MinLength } from 'class-validator';
import { NormalizeEmail } from '../../common/normalize-email';

export class CreateUserDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  fullName!: string;

  @ApiProperty({ example: 'john@example.com' })
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '+1234567890' })
  @IsString()
  phoneNumber!: string;

  @ApiProperty({ example: '1990-05-15' })
  @IsDateString()
  dateOfBirth!: string;

  @ApiProperty({ example: 'secret123', minLength: 6 })
  @IsString()
  @MinLength(6)
  password!: string;
}
