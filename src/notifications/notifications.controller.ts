import {
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Patch,
  Request,
  Sse,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/users.service';

type AuthRequest = { user: Omit<User, 'password'> };

@ApiTags('Notifications')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get own notifications (centers, admins, users)' })
  @ApiResponse({
    status: 200,
    description: 'Returns up to 20 latest notifications with linked report',
  })
  async getNotifications(@Request() req: AuthRequest) {
    const data = await this.notificationsService.getForRecipient(req.user.id);
    return { success: true, data };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count own unread notifications' })
  async getUnreadCount(@Request() req: AuthRequest) {
    const count = await this.notificationsService.getUnreadCount(req.user.id);
    return { success: true, data: { count } };
  }

  @Sse('stream')
  @ApiOperation({
    summary: 'Live events (Server-Sent Events)',
    description:
      'Events: `notification` (new notification), `report` (current state of a report), `ping` (keep-alive). Needs the Authorization header. Reconnect when the stream closes, then refetch lists.',
  })
  stream(@Request() req: AuthRequest): Observable<MessageEvent> {
    return this.notificationsService.stream(req.user.id, req.user.role);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all own notifications as read' })
  markAllAsRead(@Request() req: AuthRequest) {
    return this.notificationsService.markAllAsRead(req.user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthRequest,
  ) {
    return this.notificationsService.markAsRead(id, req.user.id);
  }
}
