import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

const ITERATIONS = 210_000;
const KEYLEN = 32;
const DIGEST = "sha256";

export interface PasswordHash {
  salt: string;
  hash: string;
}

export function hashPassword(password: string): PasswordHash {
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, ITERATIONS, KEYLEN, DIGEST).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, stored: PasswordHash): boolean {
  const candidate = pbkdf2Sync(password, stored.salt, ITERATIONS, KEYLEN, DIGEST);
  const expected = Buffer.from(stored.hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function encodeHash(h: PasswordHash): string {
  return `${ITERATIONS}:${h.salt}:${h.hash}`;
}

export function decodeHash(encoded: string): PasswordHash {
  const [iterations, salt, hash] = encoded.split(":");
  if (iterations !== String(ITERATIONS) || !salt || !hash) {
    throw new Error("Invalid stored password hash");
  }
  return { salt, hash };
}

export const isStrongEnough = (pw: string): boolean => pw.length >= 8;