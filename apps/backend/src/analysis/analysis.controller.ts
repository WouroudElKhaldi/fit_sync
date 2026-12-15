import { Controller, Get, Param } from '@nestjs/common';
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
  ) {
    await this.access.user(caller, userId);
    return this.analysis.analyse(userId);
  }
}
