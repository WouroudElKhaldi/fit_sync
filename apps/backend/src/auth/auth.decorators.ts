import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '@fitsync/database';
import type { AuthUser } from './token.service';

export type AuthRequest = Request & { user: AuthUser };

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Every route needs a signed-in user unless it is marked with this. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
