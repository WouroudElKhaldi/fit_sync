import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public } from './auth.decorators';
import { AuthService } from './auth.service';
import type { AuthUser } from './token.service';

// Guessing passwords and codes has to be slow.
@Throttle({ default: { ttl: 60_000, limit: 10 } })
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() payload: unknown) {
    return this.authService.register(payload);
  }

  @Public()
  @HttpCode(200)
  @Post('login')
  login(@Body() payload: unknown) {
    return this.authService.login(payload);
  }

  @HttpCode(200)
  @Post('logout')
  logout(@CurrentUser() user: AuthUser) {
    return this.authService.logout(user.id);
  }

  @Public()
  @HttpCode(200)
  @Post('send-verification')
  sendVerification(@Body() payload: unknown) {
    return this.authService.sendVerification(payload);
  }

  @Public()
  @HttpCode(200)
  @Post('verify')
  verify(@Body() payload: unknown) {
    return this.authService.verify(payload);
  }

  @Public()
  @HttpCode(200)
  @Post('forgot-password')
  forgotPassword(@Body() payload: unknown) {
    return this.authService.forgotPassword(payload);
  }

  @Public()
  @HttpCode(200)
  @Post('reset-password')
  resetPassword(@Body() payload: unknown) {
    return this.authService.resetPassword(payload);
  }
}
