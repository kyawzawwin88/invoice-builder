import { TOKEN_BYTES, generateToken, hashToken } from "./token";

describe("tokens", () => {
  it("are 32 random bytes, different each time", () => {
    const token = generateToken();
    expect(Buffer.from(token, "base64url")).toHaveLength(TOKEN_BYTES);
    expect(generateToken()).not.toBe(token);
  });

  it("hash to a SHA-256 hex digest that does not contain the token", () => {
    const hash = hashToken("abc");
    expect(hash).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hashToken("abd")).not.toBe(hash);
  });
});
