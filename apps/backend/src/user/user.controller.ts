import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { UserService } from './user.service';

@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly access: AccessService,
  ) {}

  @Roles('ADMIN')
  @Get()
  listAllUsers(@Query('role') role?: string) {
    return this.userService.listAllUsers(role);
  }

  @Get('search')
  search(@CurrentUser() caller: AuthUser, @Query('q') query?: string) {
    return this.userService.search(caller, query);
  }

  @Get(':userId/notifications')
  getNotifications(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.self(caller, userId);
    return this.userService.getNotifications(userId);
  }

  @Get(':userId')
  async getUserProfile(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    await this.access.user(caller, userId);
    return this.userService.getUserProfile(userId);
  }

  @Roles('ADMIN')
  @Post('admin-create')
  adminCreateUser(@Body() payload: unknown) {
    return this.userService.adminCreateUser(payload);
  }

  @Patch(':userId')
  updateUserProfile(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Body() payload: unknown,
  ) {
    this.access.selfOrAdmin(caller, userId);
    return this.userService.updateUserProfile(caller, userId, payload);
  }

  @Delete(':userId')
  deleteAccount(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    this.access.selfOrAdmin(caller, userId);
    return this.userService.deleteAccount(userId);
  }

  /** An athlete picks a trainer by request (see connections). Only an admin can assign one directly. */
  @Roles('ADMIN')
  @Post(':clientId/assign-trainer')
  assignTrainer(
    @Param('clientId') clientId: string,
    @Body() payload: { trainerId?: string },
  ) {
    return this.userService.assignTrainer(clientId, payload?.trainerId);
  }

  /** The athlete or their trainer can end the relationship. */
  @Delete(':clientId/trainer')
  async removeTrainer(
    @CurrentUser() caller: AuthUser,
    @Param('clientId') clientId: string,
  ) {
    await this.access.user(caller, clientId);
    return this.userService.removeTrainer(clientId);
  }
}
