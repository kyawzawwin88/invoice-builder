// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { LoginPage, RegisterPage, SelectAppPage } from "./pages";

const requireSession = vi.hoisted(() => vi.fn());
vi.mock("./actions", () => ({ register: vi.fn(), signIn: vi.fn(), selectApp: vi.fn() }));
vi.mock("./next-auth", () => ({ createAuth: () => ({ requireSession }) }));

describe("shared auth pages", () => {
  it.each([
    ["sign-in", "Sign in", <LoginPage appId="freelancers" key="l" />],
    ["registration", "Create an account", <RegisterPage appId="freelancers" key="r" />],
  ])("renders only the centered %s panel, with no left navigation", (_name, heading, page) => {
    const { container } = render(page);
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeTruthy();
    expect(screen.getByRole("main").classList.contains("ib-centered-main")).toBe(true);
    expect(container.querySelector("aside, nav, .ib-nav")).toBeNull();
    expect(container.querySelector("button[type=submit]")?.className).toContain("--ib-neutral");
    expect(screen.queryByRole("link", { name: "Freelancers" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Invoice Builder" })).toBeNull();
    expect(screen.queryByRole("button", { name: /theme|log ?out/i })).toBeNull();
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
