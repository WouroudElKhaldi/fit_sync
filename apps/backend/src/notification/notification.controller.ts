import { Controller, Get, Param, Post } from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { NotificationService } from './notification.service';

@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly access: AccessService,
  ) {}

  @Get(':userId')
  getUserNotifications(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.notificationService.getUserNotifications(userId);
  }

  @Post(':userId/read-all')
  markAllAsRead(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.notificationService.markAllAsRead(userId);
  }

  @Post(':userId/read/:notificationId')
  markAsRead(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Param('notificationId') notificationId: string,
  ) {
    this.access.self(caller, userId);
    return this.notificationService.markAsRead(notificationId, userId);
  }
}
