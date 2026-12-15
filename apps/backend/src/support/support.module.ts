import {
  Body,
  Controller,
  Module,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ComplaintSchema } from '@fitsync/shared-types';
import { CurrentUser } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/token.service';
import { Mailer } from '../common/mailer';
import { parse } from '../common/validate';

@Controller('support')
export class SupportController {
  constructor(private readonly mailer: Mailer) {}

  /** Who wrote it comes from the sign-in, never from the form. Plain text, so nothing in it can run. */
  @Throttle({ default: { ttl: 3_600_000, limit: 5 } })
  @Post('complain')
  async complain(@CurrentUser() user: AuthUser, @Body() payload: unknown) {
    const { complaint } = parse(ComplaintSchema, payload);
    const sent = await this.mailer.send({
      to: process.env.SUPPORT_EMAIL ?? process.env.SMTP_USER ?? 'support',
      replyTo: user.email,
      subject: `FitSync support: ${user.username}`,
      text: `${complaint}\n\n${user.fullName} (${user.role})\n${user.email}`,
    });
    if (!sent) {
      throw new ServiceUnavailableException(
        'Your message could not be sent. Please try again later.',
      );
    }
    return { success: true };
  }
}

@Module({ controllers: [SupportController] })
export class SupportModule {}
