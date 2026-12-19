import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import LoginPage from "./login/page";
import RegisterPage from "./register/page";
import DashboardPage from "./dashboard/page";
import { app } from "../domains/multi-currency-billing/entry";
import { signOut } from "../domains/identity/actions";

const auth = vi.hoisted(() => ({
  signOut: vi.fn(async () => undefined),
  requireSession: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => auth }));
vi.mock("@invoice-builder/nextjs-auth/pages", () => ({
  LoginPage: ({ appId }: { appId: string }) => <p>login page {appId}</p>,
  RegisterPage: ({ appId }: { appId: string }) => <p>register page {appId}</p>,
}));

describe("cross-border authentication", () => {
  it("renders the shared login and register pages with this app's identity", () => {
    render(<LoginPage />);
    expect(screen.getByText(`login page ${app.id}`)).toBeTruthy();
    render(<RegisterPage />);
    expect(screen.getByText(`register page ${app.id}`)).toBeTruthy();
  });

  it("delegates sign-out to the shared auth", async () => {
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
