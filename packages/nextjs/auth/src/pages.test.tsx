// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { LoginPage, RegisterPage, SelectAppPage } from "./pages";

const requireSession = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({ register: vi.fn(), signIn: vi.fn(), selectApp: vi.fn() }));
vi.mock("./next-auth", () => ({ createAuth: () => ({ requireSession }) }));

function currentApp(): (string | null)[] {
  return screen
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
}

describe("shared auth pages", () => {
  it("renders only the centered sign-in panel, with no left navigation", () => {
    const { container } = render(<LoginPage appId="freelancers" />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("main").classList.contains("ib-centered-main")).toBe(true);
    expect(container.querySelector("aside, nav, .ib-nav")).toBeNull();
    expect(screen.queryByRole("link", { name: "Freelancers" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Invoice Builder" })).toBeNull();
    expect(screen.queryByRole("button", { name: /theme|log ?out/i })).toBeNull();
  });

  it("renders the registration form inside the shell for the given app", () => {
    render(<RegisterPage appId="cross-border" />);
    expect(screen.getByRole("heading", { level: 1, name: "Create an account" })).toBeTruthy();
    expect(currentApp()).toEqual(["Cross-border businesses"]);
  });

  it("does not render the workspace navigation on the registration page", () => {
    render(<RegisterPage appId="freelancers" />);
    expect(screen.queryByRole("navigation", { name: "Workspace" })).toBeNull();
  });
});

describe("SelectAppPage", () => {
  it("requires a session and lists the apps to choose from", async () => {
    render(await SelectAppPage({ appId: "freelancers" }));
    expect(requireSession).toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Choose your app" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Recruitment agencies/ })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Invoice Builder apps" })).toBeNull();
    expect(screen.queryByRole("banner")).toBeNull();
    expect(screen.queryByRole("link", { name: "Freelancers" })).toBeNull();
  });

  it("does not render when the session check redirects", async () => {
    requireSession.mockRejectedValueOnce(new Error("REDIRECT:/login"));
    await expect(SelectAppPage({ appId: "freelancers" })).rejects.toThrow("REDIRECT:/login");
  });
});
