import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ActionToolbar, ToolbarLink } from "./action-toolbar";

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
});
