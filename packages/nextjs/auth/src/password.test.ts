import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("produces a salted argon2id hash that verifies", async () => {
    const first = await hashPassword("correct horse");
    const second = await hashPassword("correct horse");
    expect(first).toMatch(/^\$argon2id\$/);
    expect(first).not.toContain("correct horse");
    expect(first).not.toBe(second);
    await expect(verifyPassword(first, "correct horse")).resolves.toBe(true);
    await expect(verifyPassword(first, "wrong password")).resolves.toBe(false);
  });
});
