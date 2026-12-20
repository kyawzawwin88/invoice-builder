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

const radio = (name: string) => screen.getByRole("radio", { name });

describe("ThemeToggle", () => {
  it("is a glass radio group named Theme, with no visible Theme label", () => {
    const { container } = render(<ThemeToggle />);
    expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
    expect(container.querySelector(".liqui-glass.ib-toggle-group")).toBeTruthy();
    expect(container.querySelector("legend")).toBeNull();
    expect(container.textContent).not.toContain("Theme");
    expect(screen.getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual([
      "system",
      "light",
      "dark",
    ]);
  });

  it("defaults to System and follows the system preference", () => {
    systemDark = true;
    render(<ThemeToggle />);
    expect((radio("System") as HTMLInputElement).checked).toBe(true);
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
    fireEvent.click(radio("Light"));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.cookie).toContain(`${THEME_COOKIE}=light`);
    expect((radio("Light") as HTMLInputElement).checked).toBe(true);
    systemDark = false;
    act(() => listeners.forEach((listener) => listener()));
    expect(listeners).toHaveLength(0);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("restores the stored choice after a reload", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    render(<ThemeToggle />);
    expect((radio("Dark") as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("returns to following the system when System is chosen again", () => {
    document.cookie = `${THEME_COOKIE}=dark; path=/`;
    render(<ThemeToggle />);
    fireEvent.click(radio("System"));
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
    expect(html).toMatch(/checked=""[^>]*value="system"/);
    expect(html).not.toMatch(/checked=""[^>]*value="dark"/);
  });
});
