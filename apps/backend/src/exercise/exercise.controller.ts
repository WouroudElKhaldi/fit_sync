import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { Roles } from '../auth/auth.decorators';
import { ExerciseService } from './exercise.service';
import { ExerciseAdminService } from './exercise-admin.service';

@Controller('exercises')
export class ExerciseController {
  constructor(
    private readonly exerciseService: ExerciseService,
    private readonly exerciseAdminService: ExerciseAdminService,
  ) {}

  // ─── Public Read ──────────────────────────────────────────────────────────

  @Get()
  async findAllExercises(
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('muscleCategory') muscleCategory?: string,
  ) {
    return this.exerciseService.findAllExercises(
      search,
      page,
      limit,
      muscleCategory,
    );
  }

  @Get('library/version')
  async libraryVersion() {
    return { version: await this.exerciseService.libraryVersion() };
  }

  @Get('library')
  library() {
    return this.exerciseService.library();
  }

  @Get('muscles')
  async findAllMuscles() {
    return this.exerciseService.findAllMuscles();
  }

  @Get('equipment')
  async findAllEquipment() {
    return this.exerciseService.findAllEquipment();
  }

  @Get('muscle/:muscleId')
  async findExercisesByMuscle(@Param('muscleId') muscleId: string) {
    return this.exerciseService.findExercisesByMuscle(muscleId);
  }

  @Get(':exerciseId')
  async findExerciseById(@Param('exerciseId') exerciseId: string) {
    return this.exerciseService.findExerciseById(exerciseId);
  }

  // ─── Admin: Exercise CRUD ─────────────────────────────────────────────────

  @Roles('ADMIN')
  @Post()
  async createExercise(@Body() payload: unknown) {
    return this.exerciseAdminService.createExercise(payload);
  }

  @Roles('ADMIN')
  @Patch(':exerciseId')
  async updateExercise(
    @Param('exerciseId') exerciseId: string,
    @Body() payload: unknown,
  ) {
    return this.exerciseAdminService.updateExercise(exerciseId, payload);
  }

  @Roles('ADMIN')
  @Delete(':exerciseId')
  async deleteExercise(@Param('exerciseId') exerciseId: string) {
    return this.exerciseAdminService.deleteExercise(exerciseId);
  }

  // ─── Admin: Muscle Target Mappings ────────────────────────────────────────

  @Roles('ADMIN')
  @Post(':exerciseId/muscles')
  async addMuscleTarget(
    @Param('exerciseId') exerciseId: string,
    @Body()
    payload: { muscleId?: string; targetType?: 'PRIMARY' | 'SECONDARY' },
  ) {
    if (!payload.muscleId || !payload.targetType) {
      throw new BadRequestException('muscleId and targetType are required');
    }
    return this.exerciseAdminService.addMuscleTarget(
      exerciseId,
      payload.muscleId,
      payload.targetType,
    );
  }

  @Roles('ADMIN')
  @Patch(':exerciseId/muscles/:muscleId')
  async updateMuscleTargetType(
    @Param('exerciseId') exerciseId: string,
    @Param('muscleId') muscleId: string,
    @Body() payload: { targetType?: 'PRIMARY' | 'SECONDARY' },
  ) {
    if (!payload.targetType) {
      throw new BadRequestException('targetType is required');
    }
    return this.exerciseAdminService.updateMuscleTargetType(
      exerciseId,
      muscleId,
      payload.targetType,
    );
  }

  @Roles('ADMIN')
  @Delete(':exerciseId/muscles/:muscleId')
  async removeMuscleTarget(
    @Param('exerciseId') exerciseId: string,
    @Param('muscleId') muscleId: string,
  ) {
    return this.exerciseAdminService.removeMuscleTarget(exerciseId, muscleId);
  }
}
