import { randomBytes } from "node:crypto";
import {
  decryptEmail,
  emailBlindIndex,
  encryptEmail,
  generateToken,
  hashToken,
  normalizeEmail,
} from "./crypto";

const key = randomBytes(32);
const hmacKey = randomBytes(32);

describe("email protection", () => {
  it("normalizes by trimming and lowercasing", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });

  it("blind index is stable across case and whitespace and keyed", () => {
    const index = emailBlindIndex("ada@example.com", hmacKey);
    expect(emailBlindIndex("  ADA@example.com ", hmacKey)).toBe(index);
    expect(emailBlindIndex("ada@example.com", randomBytes(32))).not.toBe(index);
    expect(index).toMatch(/^[0-9a-f]{64}$/);
  });

  it("encrypts with a random IV and decrypts back", () => {
    const first = encryptEmail("Ada@example.com", key);
    const second = encryptEmail("Ada@example.com", key);
    expect(first).not.toBe(second);
    expect(first).not.toContain("ada");
    expect(Buffer.from(first, "base64").toString("utf8")).not.toContain("example.com");
    expect(decryptEmail(first, key)).toBe("ada@example.com");
  });

  it("fails authentication on tampered ciphertext or wrong key", () => {
    const payload = Buffer.from(encryptEmail("ada@example.com", key), "base64");
    payload[payload.length - 1] ^= 1;
    expect(() => decryptEmail(payload.toString("base64"), key)).toThrow();
    expect(() => decryptEmail(encryptEmail("a@b.co", key), randomBytes(32))).toThrow();
  });
});

describe("session tokens", () => {
  it("generates unique tokens of at least 32 bytes", () => {
    const token = generateToken();
    expect(Buffer.from(token, "base64url").length).toBeGreaterThanOrEqual(32);
    expect(generateToken()).not.toBe(token);
  });

  it("hashes with SHA-256 hex, never the token itself", () => {
    const hashed = hashToken("abc");
    expect(hashed).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
