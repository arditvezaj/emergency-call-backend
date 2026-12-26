import {
  Body,
  Controller,
  Delete,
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
import {
  ChangePasswordDto,
  EditAdminProfileDto,
  EditCenterProfileDto,
  EditProfileDto,
} from './dto/update-profile.dto';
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

  @Patch('admin')
  @UseGuards(RolesGuard)
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'Update own admin profile' })
  @ApiResponse({ status: 200, description: 'Admin profile updated' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin role required' })
  updateAdminProfile(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: EditAdminProfileDto,
  ) {
    return this.profileService.updateAdminProfile(req.user.id, dto);
  }

  @Patch('center')
  @UseGuards(RolesGuard)
  @Roles(Role.Center, Role.Admin)
  @ApiOperation({ summary: 'Update center profile' })
  @ApiResponse({ status: 200, description: 'Center profile updated' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — center or admin role required',
  })
  updateAdministrationProfile(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: EditCenterProfileDto,
  ) {
    return this.profileService.updateAdministrationProfile(req.user.id, dto);
  }

  @Patch('password')
  @ApiOperation({ summary: 'Change current user password' })
  @ApiResponse({ status: 200, description: 'Password updated successfully' })
  @ApiResponse({ status: 400, description: 'Current password is incorrect' })
  changePassword(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.profileService.changePassword(req.user.id, dto);
  }

  @Delete()
  @UseGuards(RolesGuard)
  @Roles(Role.User, Role.Center)
  @ApiOperation({ summary: 'Delete current user or center account' })
  @ApiResponse({ status: 200, description: 'Account deleted successfully' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — user or center role required',
  })
  deleteAccount(@Request() req: { user: Omit<User, 'password'> }) {
    return this.profileService.deleteAccount(req.user.id, req.user.role);
  }
}
