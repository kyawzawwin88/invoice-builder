import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ActionToolbar, ToolbarButton, ToolbarLink } from "./action-toolbar";

describe("ActionToolbar", () => {
  it("is a named toolbar and moves focus between links with the arrow keys", async () => {
    render(
      <ActionToolbar label="Things actions">
        <ToolbarLink href="/a">First</ToolbarLink>
        <ToolbarLink href="/b">Second</ToolbarLink>
      </ActionToolbar>,
    );
    const bar = screen.getByRole("toolbar", { name: "Things actions" });
    expect(bar.classList.contains("liqui-glass")).toBe(true);
    const first = screen.getByRole("link", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("link", { name: "Second" })));
  });

  it("holds an action button that moves focus like a link", async () => {
    const onClick = vi.fn();
    render(
      <ActionToolbar label="Things actions">
        <ToolbarLink href="/a">First</ToolbarLink>
        <ToolbarButton onClick={onClick}>Run it</ToolbarButton>
      </ActionToolbar>,
    );
    const first = screen.getByRole("link", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    const button = screen.getByRole("button", { name: "Run it" });
    await waitFor(() => expect(document.activeElement).toBe(button));
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

});

describe("ToolbarButton loading", () => {
  it("shows a hidden spinner and disables a loading button, and keeps its name", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <ActionToolbar label="Things actions">
        <ToolbarButton onClick={onClick}>Run it</ToolbarButton>
      </ActionToolbar>,
    );
    const idle = screen.getByRole("button", { name: "Run it" });
    expect(idle.querySelector("[aria-hidden]")).toBeNull();
    rerender(
      <ActionToolbar label="Things actions">
        <ToolbarButton loading onClick={onClick}>Run it</ToolbarButton>
      </ActionToolbar>,
    );
    const busy = screen.getByRole("button", { name: "Run it" });
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    const spinner = busy.querySelector('[aria-hidden="true"]');
    expect(spinner?.className).toContain("animate-spin");
    expect(spinner?.className).toContain("motion-reduce:animate-none");
  });

  it("stays disabled when asked to, without a spinner", () => {
    render(
      <ActionToolbar label="Things actions">
        <ToolbarButton disabled>Run it</ToolbarButton>
      </ActionToolbar>,
    );
    const button = screen.getByRole("button", { name: "Run it" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.querySelector("[aria-hidden]")).toBeNull();
  });
});
