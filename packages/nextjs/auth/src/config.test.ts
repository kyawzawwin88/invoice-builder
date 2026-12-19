import { randomBytes } from "node:crypto";
import { loadAuthConfig } from "./config";

const key32 = randomBytes(32).toString("base64");
const base = {
  MONGODB_URI: "mongodb://localhost:27017",
  AUTH_EMAIL_ENCRYPTION_KEY: key32,
  AUTH_EMAIL_HMAC_KEY: key32,
};

describe("loadAuthConfig", () => {
  it("loads keys and defaults the database name", () => {
    const config = loadAuthConfig(base);
    expect(config.dbName).toBe("invoice_builder");
    expect(config.emailKey).toHaveLength(32);
    expect(config.hmacKey).toHaveLength(32);
    expect(loadAuthConfig({ ...base, MONGODB_DB: "custom" }).dbName).toBe("custom");
  });

  it("names the missing variable", () => {
    expect(() => loadAuthConfig({ ...base, MONGODB_URI: undefined })).toThrow("MONGODB_URI");
    expect(() => loadAuthConfig({ ...base, AUTH_EMAIL_HMAC_KEY: "" })).toThrow(
      "AUTH_EMAIL_HMAC_KEY",
    );
  });

  it("rejects short or wrong-sized keys", () => {
    const short = randomBytes(8).toString("base64");
    expect(() => loadAuthConfig({ ...base, AUTH_EMAIL_ENCRYPTION_KEY: short })).toThrow("32 bytes");
    expect(() => loadAuthConfig({ ...base, AUTH_EMAIL_HMAC_KEY: short })).toThrow("32 bytes");
    const long = randomBytes(48).toString("base64");
    expect(() => loadAuthConfig({ ...base, AUTH_EMAIL_ENCRYPTION_KEY: long })).toThrow("exactly");
    expect(loadAuthConfig({ ...base, AUTH_EMAIL_HMAC_KEY: long }).hmacKey).toHaveLength(48);
  });
});
