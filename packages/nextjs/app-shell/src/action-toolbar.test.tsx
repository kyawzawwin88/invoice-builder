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
    expect(bar.classList.contains("ib-action-toolbar")).toBe(true);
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
    expect(button.classList.contains("ib-action-toolbar__link")).toBe(true);
  });
});
