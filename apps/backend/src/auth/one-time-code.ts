import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { jwtSecret } from './token.service';

export const CODE_LIFETIME_MS = 15 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

/** Only the hash is stored, tied to the email, so a database leak does not reveal usable codes. */
export const hashCode = (email: string, code: string) =>
  createHmac('sha256', jwtSecret()).update(`${email}:${code}`).digest('hex');

export function newCode(email: string) {
  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    code,
    hash: hashCode(email, code),
    expiresAt: new Date(Date.now() + CODE_LIFETIME_MS),
  };
}

export function codeMatches(
  email: string,
  code: string,
  hash: string | null,
  expiresAt: Date | null,
): boolean {
  if (!hash || !expiresAt || expiresAt.getTime() < Date.now()) return false;
  const expected = Buffer.from(hash);
  const actual = Buffer.from(hashCode(email, code));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
