import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

const IV_BYTES = 12;
const TAG_BYTES = 16;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Deterministic HMAC-SHA-256 of the normalized email, used for lookup and uniqueness. */
export function emailBlindIndex(email: string, hmacKey: Buffer): string {
  return createHmac("sha256", hmacKey).update(normalizeEmail(email)).digest("hex");
}

/** AES-256-GCM; output is base64(iv || tag || ciphertext). */
export function encryptEmail(email: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(normalizeEmail(email), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function decryptEmail(payload: string, key: Buffer): string {
  const bytes = Buffer.from(payload, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, IV_BYTES));
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([
    decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]).toString("utf8");
}

/** Opaque 256-bit session token. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
