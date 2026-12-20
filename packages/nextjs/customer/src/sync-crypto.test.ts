import { randomBytes } from "node:crypto";
import { open, parseTokenKey, seal } from "./sync-crypto";

describe("parseTokenKey", () => {
  it("accepts base64 of exactly 32 bytes", () => {
    const key = randomBytes(32);
    expect(parseTokenKey(key.toString("base64"))?.equals(key)).toBe(true);
  });

  it("rejects a missing or wrong-sized key", () => {
    expect(parseTokenKey(undefined)).toBeNull();
    expect(parseTokenKey("")).toBeNull();
    expect(parseTokenKey(randomBytes(16).toString("base64"))).toBeNull();
  });
});

describe("seal and open", () => {
  const key = randomBytes(32);

  it("round-trips and hides the plain text", () => {
    const sealed = seal("secret-token", key);
    expect(sealed).not.toContain("secret-token");
    expect(open(sealed, key)).toBe("secret-token");
  });

  it("uses a new IV each time", () => {
    expect(seal("a", key)).not.toBe(seal("a", key));
  });

  it("throws for the wrong key or a changed value", () => {
    const sealed = seal("secret", key);
    expect(() => open(sealed, randomBytes(32))).toThrow();
    const bytes = Buffer.from(sealed, "base64");
    bytes[bytes.length - 1] ^= 1;
    expect(() => open(bytes.toString("base64"), key)).toThrow();
  });
});
