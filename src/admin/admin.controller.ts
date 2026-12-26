import {
  Controller,
  Delete,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/users.service';
import { UpdateProfileDto } from '../users/dto/update-profile.dto';
import { UpdateAdministrationProfileDto } from '../users/dto/update-administration-profile.dto';

@ApiTags('Admin')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.Admin)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Global platform statistics' })
  @ApiResponse({
    status: 200,
    description: 'Returns user, center, and report counts',
  })
  getStats() {
    return this.adminService.getStats();
  }

  @Get('users')
  @ApiOperation({ summary: 'List all regular users (paginated)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  getUsers(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
  ) {
    return this.adminService.getAllUsers(page, limit);
  }

  @Get('centers')
  @ApiOperation({ summary: 'List all centers (paginated)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  getCenters(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
  ) {
    return this.adminService.getAllCenters(page, limit);
  }

  @Patch('centers/:id/activate')
  @ApiOperation({ summary: 'Activate a center' })
  @ApiResponse({ status: 200, description: 'Center activated' })
  @ApiResponse({ status: 404, description: 'Center not found' })
  activateCenter(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.setCenterActive(id, true);
  }

  @Patch('centers/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a center' })
  @ApiResponse({ status: 200, description: 'Center deactivated' })
  @ApiResponse({ status: 404, description: 'Center not found' })
  deactivateCenter(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.setCenterActive(id, false);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Edit a user by ID' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.adminService.updateUser(id, dto);
  }

  @Patch('centers/:id')
  @ApiOperation({ summary: 'Edit a center by ID' })
  @ApiResponse({ status: 200, description: 'Center updated' })
  @ApiResponse({ status: 404, description: 'Center not found' })
  updateCenter(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdministrationProfileDto,
  ) {
    return this.adminService.updateCenter(id, dto);
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Delete a user by ID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  deleteUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.deleteUser(id);
  }

  @Delete('centers/:id')
  @ApiOperation({
    summary: 'Delete a center by ID',
    description: 'Its open reports move to other centers or alert the admins.',
  })
  @ApiResponse({ status: 200, description: 'Center deleted' })
  deleteCenter(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.deleteCenter(id, req.user.id);
  }

  @Get('reports')
  @ApiOperation({ summary: 'List all reports across all centers (paginated)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'centerId', required: false })
  getReports(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 20,
    @Query('status') status?: string,
    @Query('centerId') centerId?: string,
  ) {
    return this.adminService.getAllReports({ page, limit, status, centerId });
  }

  @Delete('reports/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a report by ID' })
  @ApiResponse({ status: 200, description: 'Report deleted' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  deleteReport(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.deleteReport(id);
  }
}
