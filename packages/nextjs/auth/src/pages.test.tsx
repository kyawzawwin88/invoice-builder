// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { LoginPage, RegisterPage } from "./pages";

vi.mock("./actions", () => ({ register: vi.fn(), signIn: vi.fn() }));

function currentApp(): (string | null)[] {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
}

describe("shared auth pages", () => {
  it("renders the sign-in form inside the shell for the given app", () => {
    render(<LoginPage appId="freelancers" />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(currentApp()).toEqual(["Freelancers"]);
  });

  it("renders the registration form inside the shell for the given app", () => {
    render(<RegisterPage appId="cross-border" />);
    expect(screen.getByRole("heading", { level: 1, name: "Create an account" })).toBeTruthy();
    expect(currentApp()).toEqual(["Cross-border businesses"]);
  });

  it.each([
    ["sign-in", <LoginPage appId="freelancers" key="l" />],
    ["registration", <RegisterPage appId="freelancers" key="r" />],
  ])("does not render the workspace navigation on the %s page", (_name, page) => {
    render(page);
    expect(screen.queryByRole("navigation", { name: "Workspace" })).toBeNull();
  });
});
