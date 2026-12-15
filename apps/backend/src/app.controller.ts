import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { prisma } from '@fitsync/database';
import { Public } from './auth/auth.decorators';

@Public()
@Controller()
export class AppController {
  @Get()
  name() {
    return { name: 'FitSync API' };
  }

  @Get('health')
  async health() {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException({ status: 'database unavailable' });
    }
  }
}
