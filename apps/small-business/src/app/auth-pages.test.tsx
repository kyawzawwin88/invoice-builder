import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import LoginPage from "./login/page";
import RegisterPage from "./register/page";
import DashboardPage from "./dashboard/page";
import { register, signIn, signOut } from "../domains/identity/actions";

const auth = vi.hoisted(() => ({
  register: vi.fn(async () => ({ error: "register" })),
  signIn: vi.fn(async () => ({ error: "sign-in" })),
  signOut: vi.fn(async () => undefined),
  requireSession: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => auth }));
vi.mock("@invoice-builder/nextjs-auth/forms", () => ({
  LoginForm: ({ action }: { action: unknown }) => <p>login form {String(action === signIn)}</p>,
  RegisterForm: ({ action }: { action: unknown }) => (
    <p>register form {String(action === register)}</p>
  ),
}));

describe("small-business authentication", () => {
  it("renders the shared login and register forms with this app's actions", () => {
    render(<LoginPage />);
    expect(screen.getByText("login form true")).toBeTruthy();
    render(<RegisterPage />);
    expect(screen.getByText("register form true")).toBeTruthy();
  });

  it("delegates actions to the shared auth", async () => {
    const data = new FormData();
    await expect(register(undefined, data)).resolves.toEqual({ error: "register" });
    await expect(signIn(undefined, data)).resolves.toEqual({ error: "sign-in" });
    await signOut();
    expect(auth.signOut).toHaveBeenCalled();
  });

  it("renders the dashboard for a valid session with sign-out", async () => {
    auth.requireSession.mockResolvedValue({ userId: "1", email: "ada@example.com" });
    render((await DashboardPage()) as ReactNode);
    expect(screen.getByRole("heading").textContent).toContain("dashboard");
    expect(screen.getByText("Signed in as ada@example.com")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("does not render the dashboard when the session check redirects", async () => {
    auth.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(DashboardPage()).rejects.toThrow("REDIRECT:/login");
  });
});
