import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { SyncSessionSchema } from '@fitsync/shared-types';
import { parse } from '../common/validate';
import { SessionService } from './session.service';

@Controller('workouts/sessions')
export class SessionController {
  constructor(
    private readonly sessionService: SessionService,
    private readonly access: AccessService,
  ) {}

  @Post('start')
  async startSession(
    @CurrentUser() caller: AuthUser,
    @Body() payload: { workoutPlanId?: string },
  ) {
    const planId = payload?.workoutPlanId ?? '';
    await this.access.trainPlan(caller, planId);
    return this.sessionService.startSession(planId);
  }

  /** The whole state of a workout, from a phone that may have been offline. Sending it twice changes nothing. */
  @Post('sync')
  async sync(@CurrentUser() caller: AuthUser, @Body() payload: unknown) {
    const data = parse(SyncSessionSchema, payload);
    await this.access.trainPlan(caller, data.planId);
    return this.sessionService.sync(caller.id, data);
  }

  @Get('by-plan/:planId')
  async getSessionByPlan(
    @CurrentUser() caller: AuthUser,
    @Param('planId') planId: string,
  ) {
    await this.access.readPlan(caller, planId);
    return this.sessionService.getSessionByPlan(planId);
  }

  @Get('history/:clientId')
  async getSessionHistory(
    @CurrentUser() caller: AuthUser,
    @Param('clientId') clientId: string,
  ) {
    await this.access.user(caller, clientId);
    return this.sessionService.getSessionHistory(clientId);
  }

  @Roles('TRAINER', 'ADMIN')
  @Get('trainer/:trainerId')
  getTrainerClientsSessions(
    @CurrentUser() caller: AuthUser,
    @Param('trainerId') trainerId: string,
  ) {
    this.access.selfOrAdmin(caller, trainerId);
    const everyone = caller.role === 'ADMIN' && caller.id === trainerId;
    return this.sessionService.getTrainerClientsSessions(trainerId, everyone);
  }

  @Get(':sessionId')
  async getSession(
    @CurrentUser() caller: AuthUser,
    @Param('sessionId') sessionId: string,
  ) {
    const session = await this.sessionService.getSession(sessionId);
    await this.access.user(caller, session.workoutPlan.clientId);
    return session;
  }

  @Patch('set/:setId')
  updateSetExecution(
    @CurrentUser() caller: AuthUser,
    @Param('setId') setId: string,
    @Body() payload: unknown,
  ) {
    return this.sessionService.updateSetExecution(caller.id, setId, payload);
  }

  @Post(':sessionId/complete')
  completeSession(
    @CurrentUser() caller: AuthUser,
    @Param('sessionId') sessionId: string,
    @Body() payload: { clientNotes?: string },
  ) {
    return this.sessionService.completeSession(
      caller.id,
      sessionId,
      payload?.clientNotes,
    );
  }

  @Roles('TRAINER', 'ADMIN')
  @Patch(':sessionId/feedback')
  async submitTrainerFeedback(
    @CurrentUser() caller: AuthUser,
    @Param('sessionId') sessionId: string,
    @Body() payload: unknown,
  ) {
    const session = await this.sessionService.getSession(sessionId);
    await this.access.writePlan(caller, session.workoutPlan.id);
    return this.sessionService.submitTrainerFeedback(sessionId, payload);
  }
}
