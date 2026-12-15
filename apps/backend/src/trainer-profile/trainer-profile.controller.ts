import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { TrainerProfileService } from './trainer-profile.service';

@Controller('trainer-profiles')
export class TrainerProfileController {
  constructor(
    private readonly service: TrainerProfileService,
    private readonly access: AccessService,
  ) {}

  @Get()
  listActiveTrainers(@Query('search') search?: string) {
    return this.service.listActiveTrainers(search);
  }

  @Get(':userId')
  getProfile(@Param('userId') userId: string) {
    return this.service.getProfile(userId);
  }

  @Patch(':userId')
  updateProfile(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Body() payload: unknown,
  ) {
    this.access.selfOrAdmin(caller, userId);
    return this.service.updateProfile(userId, payload);
  }

  /** One rating per athlete, and only for their own trainer. Rating again replaces the first. */
  @Post(':userId/rate')
  rateTrainer(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Body() payload: unknown,
  ) {
    return this.service.rate(caller, userId, payload);
  }
}
