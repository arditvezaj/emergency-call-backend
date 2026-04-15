import {
  Body,
  Controller,
  Get,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ProfileService } from './profile.service';
import { EditProfileDto, ChangePasswordDto } from './dto/update-profile.dto';
import { UpdateAdministrationProfileDto } from '../users/dto/update-administration-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/users.service';

@ApiTags('Profile')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  @ApiResponse({ status: 200, description: 'Returns the user profile' })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  getProfile(@Request() req: { user: Omit<User, 'password'> }) {
    return this.profileService.getProfile(req.user.id);
  }

  @Patch()
  @UseGuards(RolesGuard)
  @Roles(Role.User)
  @ApiOperation({ summary: 'Update own user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 403, description: 'Forbidden — user role required' })
  updateProfile(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: EditProfileDto,
  ) {
    return this.profileService.updateProfile(req.user.id, dto);
  }

  @Patch('administration')
  @UseGuards(RolesGuard)
  @Roles(Role.Administration, Role.Admin)
  @ApiOperation({ summary: 'Update administration center profile' })
  @ApiResponse({ status: 200, description: 'Administration profile updated' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — administration or admin role required',
  })
  updateAdministrationProfile(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: UpdateAdministrationProfileDto,
  ) {
    return this.profileService.updateAdministrationProfile(req.user.id, dto);
  }

  @Patch('password')
  @ApiOperation({ summary: 'Change current user password' })
  @ApiResponse({ status: 200, description: 'Password updated successfully' })
  changePassword(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.profileService.changePassword(req.user.id, dto);
  }
}
