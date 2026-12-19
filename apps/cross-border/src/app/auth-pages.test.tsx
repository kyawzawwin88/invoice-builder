import { render, screen } from "@testing-library/react";
import LoginPage from "./login/page";
import RegisterPage from "./register/page";
import SelectAppPage from "./select-app/page";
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
  SelectAppPage: ({ appId }: { appId: string }) => <p>select app page {appId}</p>,
}));

describe("cross-border authentication", () => {
  it("renders the shared login, register and select-app pages with this app's identity", () => {
    render(<LoginPage />);
    expect(screen.getByText(`login page ${app.id}`)).toBeTruthy();
    render(<RegisterPage />);
    expect(screen.getByText(`register page ${app.id}`)).toBeTruthy();
    render(<SelectAppPage />);
    expect(screen.getByText(`select app page ${app.id}`)).toBeTruthy();
  });

  it("delegates sign-out to the shared auth", async () => {
    await signOut();
    expect(auth.signOut).toHaveBeenCalled();
  });
});
