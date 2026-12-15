import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { AccessService } from '../auth/access.service';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { BiometricService } from './biometric.service';

@Controller('biometrics')
export class BiometricController {
  constructor(
    private readonly biometricService: BiometricService,
    private readonly access: AccessService,
  ) {}

  @Delete('log/:logId')
  deleteBiometricLog(
    @CurrentUser() caller: AuthUser,
    @Param('logId') logId: string,
  ) {
    return this.biometricService.deleteBiometricLog(caller, logId);
  }

  @Post(':userId')
  logBiometric(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Body() payload: unknown,
  ) {
    this.access.self(caller, userId);
    return this.biometricService.logBiometric(userId, payload);
  }

  @Get(':userId/history')
  async getBiometricHistory(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    await this.access.user(caller, userId);
    return this.biometricService.getBiometricHistory(userId);
  }

  @Get(':userId/latest')
  async getLatestBiometric(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    await this.access.user(caller, userId);
    return this.biometricService.getLatestBiometric(userId);
  }

  @Post(':userId/prs/:exerciseId')
  logPersonalRecord(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Param('exerciseId') exerciseId: string,
    @Body() payload: unknown,
  ) {
    this.access.self(caller, userId);
    return this.biometricService.logPersonalRecord(userId, exerciseId, payload);
  }

  @Get(':userId/prs')
  async getPersonalRecords(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
  ) {
    await this.access.user(caller, userId);
    return this.biometricService.getPersonalRecords(userId);
  }
}
