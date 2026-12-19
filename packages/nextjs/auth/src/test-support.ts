import { randomBytes } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";

export function testEnv(uri: string): Record<string, string> {
  return {
    MONGODB_URI: uri,
    MONGODB_DB: "auth_test",
    AUTH_EMAIL_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
    AUTH_EMAIL_HMAC_KEY: randomBytes(32).toString("base64"),
  };
}

export function startMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create();
}
