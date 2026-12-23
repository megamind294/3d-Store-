import {randomBytes, scrypt as nodeScrypt, timingSafeEqual} from 'node:crypto';

const KEY_LENGTH = 64;
const COST = 16_384;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 1;
const PREFIX = 'scrypt$v=1';
const dummySalt = Buffer.alloc(16, 7).toString('base64url');
export const DUMMY_PASSWORD_HASH = `${PREFIX}$N=${COST},r=${BLOCK_SIZE},p=${PARALLELIZATION}$${dummySalt}$${Buffer.alloc(KEY_LENGTH).toString('base64url')}`;

async function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => nodeScrypt(password, salt, KEY_LENGTH, {
    N: COST, r: BLOCK_SIZE, p: PARALLELIZATION, maxmem: 32 * 1024 * 1024,
  }, (error, key) => error ? reject(error) : resolve(Buffer.from(key))));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${PREFIX}$N=${COST},r=${BLOCK_SIZE},p=${PARALLELIZATION}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split('$');
  if (parts.length !== 5 || `${parts[0]}$${parts[1]}` !== PREFIX || parts[2] !== `N=${COST},r=${BLOCK_SIZE},p=${PARALLELIZATION}`) {
    return false;
  }
  try {
    const salt = Buffer.from(parts[3], 'base64url');
    const expected = Buffer.from(parts[4], 'base64url');
    if (salt.length !== 16 || expected.length !== KEY_LENGTH) return false;
    return timingSafeEqual(await derive(password, salt), expected);
  } catch {
    return false;
  }
}
