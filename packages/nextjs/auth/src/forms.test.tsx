// @vitest-environment jsdom
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LoginForm, RegisterForm } from "./forms";

describe("auth forms", () => {
  it("renders the generic login form with labelled fields", () => {
    render(<LoginForm action={async () => undefined} />);
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByLabelText("Email").getAttribute("type")).toBe("email");
    expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe("current-password");
    expect(screen.getByRole("link", { name: "Create an account" }).getAttribute("href")).toBe(
      "/register",
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders the register form with new-password and min length", () => {
    render(<RegisterForm action={async () => undefined} />);
    const password = screen.getByLabelText("Password");
    expect(password.getAttribute("autocomplete")).toBe("new-password");
    expect(password.getAttribute("minlength")).toBe("8");
    expect(screen.getByRole("button", { name: "Register" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Sign in/ }).getAttribute("href")).toBe("/login");
  });

  it("shows the action error in an alert", async () => {
    const action = vi.fn(async () => ({ error: "Invalid email or password", email: "a@b.co" }));
    render(<LoginForm action={action} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "12345678" } });
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Invalid email or password"));
    expect(action).toHaveBeenCalled();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("a@b.co");
  });
});

describe("auth forms in Burmese", () => {
  const burmese = { wrapper: ({ children }: { children: React.ReactNode }) => <LocaleProvider language="my" term="client">{children}</LocaleProvider> };

  it("translates the sign-in form and leaves the field names", () => {
    render(<LoginForm action={async () => undefined} />, burmese);
    expect(screen.getByRole("heading", { name: "ဝင်ရောက်ရန်" })).toBeTruthy();
    expect(screen.getByLabelText("အီးမေးလ်").getAttribute("name")).toBe("email");
    expect(screen.getByLabelText("စကားဝှက်").getAttribute("name")).toBe("password");
    expect(screen.getByRole("link", { name: "အကောင့် ဖွင့်ရန်" }).getAttribute("href")).toBe("/register");
  });

  it("translates the registration form", () => {
    render(<RegisterForm action={async () => undefined} />, burmese);
    expect(screen.getByLabelText("စကားဝှက်").getAttribute("autocomplete")).toBe("new-password");
    expect(screen.getByRole("button", { name: "စာရင်းသွင်းရန်" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /ဝင်ရောက်ပါ/ }).getAttribute("href")).toBe("/login");
  });
});
