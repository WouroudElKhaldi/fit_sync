import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { prisma, Role } from '@fitsync/database';

export interface AuthUser {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  username: string;
  trainerId: string | null;
}

export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters');
  }
  return secret;
}

@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  sign(user: { id: string; tokenVersion: number }): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, v: user.tokenVersion },
      { secret: jwtSecret(), algorithm: 'HS256', expiresIn: '7d' },
    );
  }

  /** The user is read again every time, so a deleted account or a changed role takes effect at once. */
  async authenticate(token: string | undefined): Promise<AuthUser> {
    const payload = await this.jwt
      .verifyAsync<{ sub: string; v: number }>(token ?? '', {
        secret: jwtSecret(),
        algorithms: ['HS256'],
      })
      .catch(() => null);
    const user =
      payload &&
      (await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          role: true,
          fullName: true,
          email: true,
          username: true,
          trainerId: true,
          tokenVersion: true,
        },
      }));
    if (!user || user.tokenVersion !== payload.v) {
      throw new UnauthorizedException('Please sign in again');
    }
    const { tokenVersion: _version, ...authUser } = user;
    return authUser;
  }
}
