import { fireEvent, render, screen } from "@testing-library/react";
import { GlassButton } from "./glass-button";

const glassOf = (element: HTMLElement) => element.closest(".liqui-glass");

describe("GlassButton links", () => {
  it("renders a real link on the default glass", () => {
    render(<GlassButton href="/customers">Customer</GlassButton>);
    const link = screen.getByRole("link", { name: "Customer" });
    expect(link.getAttribute("href")).toBe("/customers");
    expect(link.hasAttribute("aria-current")).toBe(false);
    expect(glassOf(link)).not.toBeNull();
  });

  it("marks the current page and fills it with the accent", () => {
    render(<GlassButton href="/customers" current block>Customer</GlassButton>);
    const link = screen.getByRole("link", { name: "Customer" });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.className).toContain("bg-[var(--lq-accent)]");
    expect(link.className).toContain("w-full");
  });
});

describe("GlassButton actions", () => {
  it("submits with a native accent button", () => {
    render(<GlassButton type="submit">Save</GlassButton>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.className).toContain("bg-[var(--lq-accent)]");
  });

  it("keeps a glass submit button native, so it still submits its form", () => {
    render(<GlassButton type="submit" variant="glass" block>Logout</GlassButton>);
    const button = screen.getByRole("button", { name: "Logout" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("submit");
    expect(glassOf(button)?.className).toContain("w-full");
  });

  it("uses the danger material when asked", () => {
    render(<GlassButton type="submit" variant="danger">Delete</GlassButton>);
    expect(screen.getByRole("button", { name: "Delete" }).className).toContain("bg-[var(--lq-danger)]");
  });

  it("fills a neutral submit button with the Graphite token instead of the accent", () => {
    render(<GlassButton type="submit" variant="neutral" block>Sign in</GlassButton>);
    const button = screen.getByRole("button", { name: "Sign in" });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.className).toContain("bg-[var(--ib-neutral)]");
    expect(button.className).toContain("w-full");
    expect(button.className).not.toContain("--lq-accent");
  });

  it("renders other actions as the default glass Button", () => {
    const onClick = vi.fn();
    render(<GlassButton type="button" onClick={onClick}>Add</GlassButton>);
    const button = screen.getByRole("button", { name: "Add" });
    expect(glassOf(button)).toBe(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("GlassButton hover wash", () => {
  it("follows the pill on glass links and glass submits instead of filling a square box", () => {
    render(
      <>
        <GlassButton href="/edit">Edit</GlassButton>
        <GlassButton type="submit" variant="glass">Archive</GlassButton>
      </>,
    );
    for (const control of [screen.getByRole("link", { name: "Edit" }), screen.getByRole("button", { name: "Archive" })]) {
      expect(control.className).toContain("group-hover:bg-");
      expect(control.className).toContain("rounded-[inherit]");
      expect(control.className).toContain("[corner-shape:inherit]");
    }
  });

  it("fills a primary link with the accent without marking it as the current page", () => {
    render(<GlassButton href="/invoices/new" variant="accent">New invoice</GlassButton>);
    const link = screen.getByRole("link", { name: "New invoice" });
    expect(link.hasAttribute("aria-current")).toBe(false);
    expect(link.className).toContain("--lq-accent");
  });
});
