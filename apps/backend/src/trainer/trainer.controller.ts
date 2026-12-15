import { Controller, Get, Param, Query } from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { TrainerService } from './trainer.service';

@Roles('TRAINER', 'ADMIN')
@Controller('trainers')
export class TrainerController {
  constructor(
    private readonly trainerService: TrainerService,
    private readonly access: AccessService,
  ) {}

  /** Your own clients. An admin can ask for another trainer's with ?trainerId= */
  @Get('clients')
  getClients(
    @CurrentUser() caller: AuthUser,
    @Query('trainerId') trainerId = caller.id,
  ) {
    this.access.selfOrAdmin(caller, trainerId);
    return this.trainerService.getClients(trainerId);
  }

  @Get('clients/:clientId/progress')
  async getClientProgress(
    @CurrentUser() caller: AuthUser,
    @Param('clientId') clientId: string,
  ) {
    await this.access.user(caller, clientId);
    return this.trainerService.getClientProgress(caller.id, clientId);
  }

  @Get(':trainerId/dashboard-stats')
  getDashboardStats(
    @CurrentUser() caller: AuthUser,
    @Param('trainerId') trainerId: string,
  ) {
    this.access.selfOrAdmin(caller, trainerId);
    return this.trainerService.getDashboardStats(trainerId);
  }

  @Get(':trainerId/analytics')
  getTrainerAnalytics(
    @CurrentUser() caller: AuthUser,
    @Param('trainerId') trainerId: string,
  ) {
    this.access.selfOrAdmin(caller, trainerId);
    return this.trainerService.getTrainerAnalytics(trainerId);
  }
}
