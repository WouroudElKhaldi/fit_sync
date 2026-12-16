import { Controller, Get, Param, Query } from '@nestjs/common';
import { KINDS, type Kind } from '@fitsync/shared-types';
import { AccessService } from '../auth/access.service';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { AnalysisService } from './analysis.service';

@Controller('analysis')
export class AnalysisController {
  constructor(
    private readonly analysis: AnalysisService,
    private readonly access: AccessService,
  ) {}

  @Get(':userId')
  async analyse(
    @CurrentUser() caller: AuthUser,
    @Param('userId') userId: string,
    @Query('days') days?: string,
    @Query('kind') kind?: string,
  ) {
    await this.access.user(caller, userId);
    return this.analysis.analyse(userId, {
      days: [7, 28, 84, 365].find((d) => String(d) === days),
      kind: kind && kind in KINDS ? (kind as Kind) : undefined,
    });
  }
}
