import { hash, verify } from "@node-rs/argon2";

/** argon2id with the library's default (OWASP-aligned) parameters; the salt is random per hash. */
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
