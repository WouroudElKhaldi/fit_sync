import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { WorkoutPlanAdminService } from './workout-plan-admin.service';
import { WorkoutService } from './workout.service';

@Controller('workouts/plans')
export class WorkoutController {
  constructor(
    private readonly workouts: WorkoutService,
    private readonly editor: WorkoutPlanAdminService,
    private readonly access: AccessService,
  ) {}

  /** For yourself, or for one of your clients. The creator is always the signed-in user. */
  @Post()
  async createPlan(@CurrentUser() caller: AuthUser, @Body() payload: unknown) {
    const data = this.workouts.parsePlan(payload);
    await this.access.user(caller, data.clientId);
    return this.workouts.createPlan(caller.id, data);
  }

  @Get('client/:clientId')
  async getClientPlans(
    @CurrentUser() caller: AuthUser,
    @Param('clientId') clientId: string,
  ) {
    await this.access.user(caller, clientId);
    return this.workouts.getClientPlans(clientId);
  }

  @Get('analytics/:clientId')
  async getVolumeAnalytics(
    @CurrentUser() caller: AuthUser,
    @Param('clientId') clientId: string,
  ) {
    await this.access.user(caller, clientId);
    return this.workouts.getVolumeAnalytics(clientId);
  }

  @Roles('TRAINER', 'ADMIN')
  @Get('trainer/:trainerId')
  getTrainerPlans(
    @CurrentUser() caller: AuthUser,
    @Param('trainerId') trainerId: string,
  ) {
    this.access.selfOrAdmin(caller, trainerId);
    const everyone = caller.role === 'ADMIN' && caller.id === trainerId;
    return this.workouts.getTrainerPlans(trainerId, everyone);
  }

  @Get(':planId')
  async getPlanById(
    @CurrentUser() caller: AuthUser,
    @Param('planId') planId: string,
  ) {
    await this.access.readPlan(caller, planId);
    return this.workouts.getPlanById(planId);
  }

  @Patch(':planId')
  async updatePlan(
    @CurrentUser() caller: AuthUser,
    @Param('planId') planId: string,
    @Body() payload: unknown,
  ) {
    await this.access.writePlan(caller, planId);
    const data = this.editor.parseChanges(payload);
    if (data.clientId) await this.access.user(caller, data.clientId);
    return this.editor.updatePlan(planId, data);
  }

  @Delete(':planId')
  async deletePlan(
    @CurrentUser() caller: AuthUser,
    @Param('planId') planId: string,
  ) {
    await this.access.writePlan(caller, planId);
    return this.editor.deletePlan(planId);
  }

  @Post(':planId/exercises')
  async addExerciseToPlan(
    @CurrentUser() caller: AuthUser,
    @Param('planId') planId: string,
    @Body() payload: unknown,
  ) {
    await this.access.writePlan(caller, planId);
    return this.editor.addExerciseToPlan(planId, payload);
  }

  @Patch('exercises/:id')
  async updateWorkoutExercise(
    @CurrentUser() caller: AuthUser,
    @Param('id') id: string,
    @Body() payload: unknown,
  ) {
    await this.access.writePlanExercise(caller, id);
    return this.editor.updateWorkoutExercise(id, payload);
  }

  @Delete('exercises/:id')
  async removeExerciseFromPlan(
    @CurrentUser() caller: AuthUser,
    @Param('id') id: string,
  ) {
    await this.access.writePlanExercise(caller, id);
    return this.editor.removeExerciseFromPlan(id);
  }

  @Post('exercises/:id/sets')
  async addSetToExercise(
    @CurrentUser() caller: AuthUser,
    @Param('id') id: string,
    @Body() payload: unknown,
  ) {
    await this.access.writePlanExercise(caller, id);
    return this.editor.addSetToExercise(id, payload);
  }

  @Patch('sets/:setId')
  async updateSet(
    @CurrentUser() caller: AuthUser,
    @Param('setId') setId: string,
    @Body() payload: unknown,
  ) {
    await this.access.writePlanSet(caller, setId);
    return this.editor.updateSet(setId, payload);
  }

  @Delete('sets/:setId')
  async deleteSet(
    @CurrentUser() caller: AuthUser,
    @Param('setId') setId: string,
  ) {
    await this.access.writePlanSet(caller, setId);
    return this.editor.deleteSet(setId);
  }
}
