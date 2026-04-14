import {
  Body,
  Controller,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateAdministrationDto } from './dto/create-administration.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateAdministrationProfileDto } from './dto/update-administration-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('administration')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Admin)
  @ApiOperation({
    summary: 'Create an administration center account (admin only)',
  })
  @ApiResponse({ status: 201, description: 'Administration account created' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin role required' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  createAdministration(@Body() dto: CreateAdministrationDto) {
    return this.usersService.createAdministration(dto);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.User)
  @ApiOperation({ summary: 'Update own user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 403, description: 'Forbidden — user role required' })
  updateProfile(
    @Request() req: { user: { id: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(req.user.id, dto);
  }

  @Patch('administration/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.Administration, Role.Admin)
  @ApiOperation({ summary: 'Update administration center profile' })
  @ApiResponse({ status: 200, description: 'Administration profile updated' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — administration or admin role required',
  })
  updateAdministrationProfile(
    @Request() req: { user: { id: string } },
    @Body() dto: UpdateAdministrationProfileDto,
  ) {
    return this.usersService.updateAdministrationProfile(req.user.id, dto);
  }
}
