import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { prisma, Prisma } from '@fitsync/database';
import {
  EmailSchema,
  LoginSchema,
  RegisterUserSchema,
  ResetPasswordSchema,
  Role,
  VerifySchema,
} from '@fitsync/shared-types';
import { Mailer } from '../common/mailer';
import { parse } from '../common/validate';
import { codeMatches, MAX_CODE_ATTEMPTS, newCode } from './one-time-code';
import { hashPassword, needsRehash, verifyPassword } from './passwords';
import { TokenService } from './token.service';

const WRONG_CODE = 'This code is wrong or has expired';
// Checked when the email is unknown, so both answers take the same time.
const NO_USER_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`;

@Injectable()
export class AuthService {
  constructor(
    private readonly mailer: Mailer,
    private readonly tokens: TokenService,
  ) {}

  async register(payload: unknown) {
    const data = parse(RegisterUserSchema, payload);
    const { code, hash, expiresAt } = newCode(data.email);

    const user = await prisma.user
      .create({
        data: {
          email: data.email,
          username: data.username,
          fullName: data.fullName,
          role: data.role,
          passwordHash: await hashPassword(data.password),
          verificationCode: hash,
          verificationExpiresAt: expiresAt,
          trainerProfile:
            data.role === Role.TRAINER ? { create: {} } : undefined,
        },
        select: {
          id: true,
          email: true,
          username: true,
          fullName: true,
          role: true,
          isVerified: true,
          createdAt: true,
        },
      })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException('This email or username is already used');
        }
        throw error;
      });

    const emailSent = await this.sendCode(
      user.email,
      'Your FitSync verification code',
      `Welcome ${user.fullName}! Your verification code is ${code}. It works for 15 minutes.`,
    );
    return { message: 'Check your email for the code', emailSent, user };
  }

  async sendVerification(payload: unknown) {
    const { email } = parse(EmailSchema, payload);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && !user.isVerified) {
      const { code, hash, expiresAt } = newCode(email);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          verificationCode: hash,
          verificationExpiresAt: expiresAt,
          verificationAttempts: 0,
        },
      });
      await this.sendCode(
        email,
        'Your FitSync verification code',
        `Your verification code is ${code}. It works for 15 minutes.`,
      );
    }
    return { message: 'If this account needs a code, it is on its way' };
  }

  async verify(payload: unknown) {
    const { email, code } = parse(VerifySchema, payload);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.isVerified) throw new BadRequestException(WRONG_CODE);

    const attempt = await prisma.user.updateMany({
      where: { id: user.id, verificationAttempts: { lt: MAX_CODE_ATTEMPTS } },
      data: { verificationAttempts: { increment: 1 } },
    });
    if (
      attempt.count === 0 ||
      !codeMatches(
        email,
        code,
        user.verificationCode,
        user.verificationExpiresAt,
      )
    ) {
      throw new BadRequestException(WRONG_CODE);
    }
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isVerified: true,
        verificationCode: null,
        verificationExpiresAt: null,
        verificationAttempts: 0,
      },
    });
    return { message: 'Your account is verified', success: true };
  }

  async login(payload: unknown) {
    const { email, password } = parse(LoginSchema, payload);
    const user = await prisma.user.findUnique({
      where: { email },
      include: { trainerProfile: true },
    });
    const correct = await verifyPassword(
      password,
      user?.passwordHash ?? NO_USER_HASH,
    );
    if (!user || !correct) {
      throw new UnauthorizedException('Wrong email or password');
    }
    if (!user.isVerified) {
      throw new BadRequestException({
        message: 'Please verify your email first',
        code: 'ACCOUNT_NOT_VERIFIED',
        email: user.email,
      });
    }
    if (needsRehash(user.passwordHash)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(password) },
      });
    }

    return {
      message: 'Signed in',
      token: await this.tokens.sign(user),
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        isVerified: user.isVerified,
        weightUnit: user.weightUnit,
        lengthUnit: user.lengthUnit,
        trainerProfile: user.trainerProfile,
      },
    };
  }

  async forgotPassword(payload: unknown) {
    const { email } = parse(EmailSchema, payload);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const { code, hash, expiresAt } = newCode(email);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordCode: hash,
          resetPasswordExpiresAt: expiresAt,
          resetPasswordAttempts: 0,
        },
      });
      await this.sendCode(
        email,
        'Reset your FitSync password',
        `Your reset code is ${code}. It works for 15 minutes. If this was not you, ignore this email.`,
      );
    }
    return { message: 'If this email has an account, a code is on its way' };
  }

  async resetPassword(payload: unknown) {
    const { email, code, newPassword } = parse(ResetPasswordSchema, payload);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException(WRONG_CODE);

    const attempt = await prisma.user.updateMany({
      where: { id: user.id, resetPasswordAttempts: { lt: MAX_CODE_ATTEMPTS } },
      data: { resetPasswordAttempts: { increment: 1 } },
    });
    if (
      attempt.count === 0 ||
      !codeMatches(
        email,
        code,
        user.resetPasswordCode,
        user.resetPasswordExpiresAt,
      )
    ) {
      throw new BadRequestException(WRONG_CODE);
    }
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(newPassword),
        resetPasswordCode: null,
        resetPasswordExpiresAt: null,
        resetPasswordAttempts: 0,
        // The code proved they own the mailbox. Old sessions stop working.
        isVerified: true,
        tokenVersion: { increment: 1 },
      },
    });
    return { message: 'Your password is changed', success: true };
  }

  /** Signs the account out everywhere. */
  async logout(userId: string) {
    await prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
    return { message: 'Signed out', success: true };
  }

  private sendCode(to: string, subject: string, text: string) {
    return this.mailer.send({ to, subject, text });
  }
}
