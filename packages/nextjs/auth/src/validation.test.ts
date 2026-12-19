import { validateCredentials } from "./validation";

const ok = { email: "ada@example.com", password: "correct horse" };

describe("validateCredentials", () => {
  it("accepts valid credentials, trimming the email", () => {
    expect(validateCredentials(ok)).toBeNull();
    expect(validateCredentials({ ...ok, email: "  ada@example.com " })).toBeNull();
  });

  it("rejects malformed or oversized emails", () => {
    for (const email of [
      "",
      "ada",
      "ada@",
      "ada@example",
      "a b@example.com",
      "@example.com",
      "a@@example.com",
      "a@b@example.com",
      "a@.com",
      "a@example.",
      "a@ex..com",
    ]) {
      expect(validateCredentials({ ...ok, email })).toBe("Enter a valid email address");
    }
    const long = `${"a".repeat(250)}@example.com`;
    expect(validateCredentials({ ...ok, email: long })).toBe("Enter a valid email address");
  });

  it("enforces password length bounds", () => {
    expect(validateCredentials({ ...ok, password: "1234567" })).toBe(
      "Password must be at least 8 characters",
    );
    expect(validateCredentials({ ...ok, password: "12345678" })).toBeNull();
    expect(validateCredentials({ ...ok, password: "x".repeat(129) })).toBe(
      "Password must be at most 128 characters",
    );
  });
});
