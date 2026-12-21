import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GlassMenu } from "./glass-menu";

const onSelect = vi.fn();
const view = (disabled = false) =>
  render(
    <GlassMenu
      disabled={disabled}
      items={[
        { label: "Open", href: "/open" },
        { label: "Remove", variant: "danger", onSelect },
      ]}
    >
      VIP
    </GlassMenu>,
  );
const trigger = () => screen.getByRole("button", { name: "VIP" });

async function open() {
  await act(async () => {
    trigger().focus();
    fireEvent.click(trigger());
  });
  await screen.findByRole("menu", { name: "VIP" });
}

describe("GlassMenu", () => {
  it("opens from its button with a link and an action", async () => {
    view();
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(screen.queryByRole("menu")).toBeNull();
    await open();
    expect(screen.getByRole("menuitem", { name: "Open" }).getAttribute("href")).toBe("/open");
    expect(screen.getByRole("menuitem", { name: "Remove" }).className).toContain("text-[var(--lq-danger)]");
    fireEvent.click(screen.getByRole("menuitem", { name: "Remove" }));
    expect(onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("closes on Escape", async () => {
    view();
    await open();
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("stays closed while disabled", () => {
    view(true);
    fireEvent.click(trigger());
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger().getAttribute("aria-disabled")).toBe("true");
  });
});
