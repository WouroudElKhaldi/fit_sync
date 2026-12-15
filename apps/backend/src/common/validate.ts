import { BadRequestException } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';

export function parse<Out, In>(
  schema: ZodType<Out, ZodTypeDef, In>,
  payload: unknown,
): Out {
  const result = schema.safeParse(payload);
  if (result.success) return result.data;
  const first = result.error.issues[0];
  throw new BadRequestException({
    message: `${first.path.join('.') || 'Request'}: ${first.message}`,
    errors: result.error.flatten().fieldErrors,
  });
}
