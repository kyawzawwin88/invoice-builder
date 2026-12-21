import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { THEME_COOKIE } from "./theme";
import { ThemeToggle } from "./theme-toggle";

type Listener = () => void;
let systemDark = false;
let listeners: Listener[] = [];

beforeEach(() => {
  systemDark = false;
  listeners = [];
  document.cookie = `${THEME_COOKIE}=; max-age=0; path=/`;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.classList.remove("dark");
  window.matchMedia = (() => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
    removeEventListener: (_type: string, listener: Listener) => {
      listeners = listeners.filter((l) => l !== listener);
    },
  })) as unknown as typeof window.matchMedia;
});

const option = (name: string) => screen.getByRole("button", { name });
const pressed = () => screen.getByRole("button", { pressed: true }).textContent;

describe("ThemeToggle", () => {
  it("is a glass toggle group named Theme, with no visible Theme label", () => {
    const { container } = render(<ThemeToggle />);
    const group = screen.getByRole("group", { name: "Theme" });
    expect(group.classList.contains("liqui-glass")).toBe(true);
    expect(container.textContent).not.toContain("Theme");
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["System", "Light", "Dark"]);
  });

  it("keeps the selected theme on when it is pressed again", () => {
    render(<ThemeToggle />);
    fireEvent.click(option("System"));
    expect(pressed()).toBe("System");
  });

  it("defaults to System and follows the system preference", () => {
    systemDark = true;
    render(<ThemeToggle />);
    expect(pressed()).toBe("System");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("follows later system changes while System is selected", () => {
    render(<ThemeToggle />);
    expect(document.documentElement.dataset.theme).toBe("light");
    systemDark = true;
    act(() => listeners.forEach((listener) => listener()));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("applies and persists an explicit choice over the system", () => {
    systemDark = true;
    render(<ThemeToggle />);
    fireEvent.click(option("Light"));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain(`${THEME_COOKIE}=light`);
    expect(pressed()).toBe("Light");
    systemDark = false;
    act(() => listeners.forEach((listener) => listener()));
    expect(listeners).toHaveLength(0);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("restores the stored choice after a reload", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    render(<ThemeToggle />);
    expect(pressed()).toBe("Dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("returns to following the system when System is chosen again", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    render(<ThemeToggle />);
    fireEvent.click(option("System"));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain(`${THEME_COOKIE}=system`);
  });

  it("removes its media query listener on unmount", () => {
    const { unmount } = render(<ThemeToggle />);
    expect(listeners).toHaveLength(1);
    unmount();
    expect(listeners).toHaveLength(0);
  });

  it("renders System on the server, before the stored choice is known", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    const html = renderToString(<ThemeToggle />);
    document.body.innerHTML = html;
    expect(pressed()).toBe("System");
    document.body.innerHTML = "";
  });
});
