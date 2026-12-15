import { randomBytes, scrypt, timingSafeEqual } from 'crypto';

const KEY_LENGTH = 64;
// Accounts made before salts were per-user. Only used to check them once, then they are re-hashed.
const LEGACY_SALT = 'fitsync-secure-salt-2026';

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${(await derive(password, salt)).toString('hex')}`;
}

export const needsRehash = (stored: string) => !stored.startsWith('scrypt$');

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [salt, hex] = needsRehash(stored)
    ? [LEGACY_SALT, stored]
    : stored.split('$').slice(1);
  const expected = Buffer.from(hex ?? '', 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
