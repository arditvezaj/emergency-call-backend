// src/profile/profile.controller.ts
import { Controller, Get, Put, Body, Req, UseGuards } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { UpdateProfileDto, ChangePasswordDto } from './dto/update-profile.dto';
// import { JwtAuthGuard } from '../auth/jwt-auth.guard'; // Example guard

@Controller('profile')
// @UseGuards(JwtAuthGuard) // Protect all profile routes
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async getProfile(@Req() req) {
    // req.user.id should be injected by your auth guard
    const userId = req.user.id;
    return this.profileService.getProfile(userId);
  }

  @Put()
  async editProfile(@Req() req, @Body() updateProfileDto: UpdateProfileDto) {
    const userId = req.user.id;
    return this.profileService.updateProfile(userId, updateProfileDto);
  }

  @Put('password')
  async changePassword(
    @Req() req,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    const userId = req.user.id;
    return this.profileService.changePassword(userId, changePasswordDto);
  }
}
