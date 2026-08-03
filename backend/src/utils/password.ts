import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// Simple token hashing (sha256-equivalent strength via bcrypt is overkill for
// high-entropy random tokens) — we store a hash of refresh tokens, never the
// raw token, so a DB leak alone can't be used to mint sessions.
import crypto from 'crypto';
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
