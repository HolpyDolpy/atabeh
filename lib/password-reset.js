import { randomToken, sha256 } from './security';

export const RESET_TTL_MS = 30 * 60 * 1000;

export function createPasswordResetToken() {
  const token = randomToken(32);
  return { token, tokenHash: sha256(token) };
}

export function hashPasswordResetToken(token) {
  return sha256(String(token || ''));
}
