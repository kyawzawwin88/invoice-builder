import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { AppShell } from "./app-shell";
import { CenteredShell } from "./centered-shell";
import { THEME_COOKIE, THEME_SCRIPT } from "./theme";

const shells = [
  ["AppShell", <AppShell key="app" appId="freelancers">page-content</AppShell>],
  ["CenteredShell", <CenteredShell key="centered">page-content</CenteredShell>],
] as const;

describe.each(shells)("%s server render", (_name, shell) => {
  afterEach(() => {
    document.cookie = `${THEME_COOKIE}=; max-age=0`;
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
  });

  it("delivers the theme script unescaped and ahead of the content, and it applies the stored theme", () => {
    const html = renderToString(shell);
    const delivered = new DOMParser().parseFromString(html, "text/html").querySelector("script")?.textContent ?? "";
    expect(delivered).toBe(THEME_SCRIPT);
    expect(html).toContain(`<script>${THEME_SCRIPT}</script>`);
    expect(html.indexOf("<script>")).toBeLessThan(html.indexOf("page-content"));

    document.cookie = `${THEME_COOKIE}=dark`;
    new Function(delivered)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("hydrates without a mismatch", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(shell);
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, shell, { onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});
