export type AuthEnv = Readonly<Record<string, string | undefined>>;

export interface AuthConfig {
  mongoUri: string;
  dbName: string;
  /** AES-256-GCM key for emails at rest (32 bytes). */
  emailKey: Buffer;
  /** HMAC-SHA-256 key for the email blind index (at least 32 bytes). */
  hmacKey: Buffer;
}

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function required(env: AuthEnv, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

function key(env: AuthEnv, name: string, minBytes: number): Buffer {
  const bytes = Buffer.from(required(env, name), "base64");
  if (bytes.length < minBytes) {
    throw new Error(`${name} must be base64 of at least ${minBytes} bytes`);
  }
  return bytes;
}

export function loadAuthConfig(env: AuthEnv): AuthConfig {
  const emailKey = key(env, "AUTH_EMAIL_ENCRYPTION_KEY", 32);
  if (emailKey.length !== 32) {
    throw new Error("AUTH_EMAIL_ENCRYPTION_KEY must be base64 of exactly 32 bytes");
  }
  return {
    mongoUri: required(env, "MONGODB_URI"),
    dbName: env.MONGODB_DB || "invoice_builder",
    emailKey,
    hmacKey: key(env, "AUTH_EMAIL_HMAC_KEY", 32),
  };
}
