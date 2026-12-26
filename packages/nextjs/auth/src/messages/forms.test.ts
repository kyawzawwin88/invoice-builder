// @vitest-environment node
import { AUTH_FORM_MESSAGES } from "./forms";

describe("auth form messages", () => {
  it("keeps the password field label in both languages", () => {
    expect(AUTH_FORM_MESSAGES.en.passwordLabel).toBe("Password");
    expect(AUTH_FORM_MESSAGES.my.passwordLabel).toBe("စကားဝှက်");
  });
});
