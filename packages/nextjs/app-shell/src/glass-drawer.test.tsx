import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { GlassDrawer } from "./glass-drawer";

function Harness({ children }: Readonly<{ children?: React.ReactNode }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <GlassDrawer open={open} onClose={() => setOpen(false)} title="New thing">
        {children}
      </GlassDrawer>
    </>
  );
}

function open() {
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
}

describe("GlassDrawer dialog", () => {
  it("renders nothing while closed", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is a modal dialog named by its visible title on a glass surface", () => {
    const { container } = render(<Harness />);
    open();
    const dialog = screen.getByRole("dialog", { name: "New thing" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const title = screen.getByRole("heading", { name: "New thing" });
    expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
    expect(container.querySelector(".liqui-glass.ib-drawer__panel")?.contains(dialog)).toBe(true);
  });

  it("moves focus to the first control of the content and returns it to the opener on close", () => {
    render(
      <Harness>
        <input aria-label="Name" />
      </Harness>,
    );
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    open();
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("focuses the close button when the content has nothing focusable", () => {
    render(<Harness>text only</Harness>);
    open();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });
});

describe("GlassDrawer closing", () => {
  it("closes without error when the opener is not an HTML element", () => {
    render(
      <>
        <svg tabIndex={0} data-testid="opener" />
        <Harness />
      </>,
    );
    screen.getByTestId("opener").focus();
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape and ignores other keys", () => {
    render(<Harness />);
    open();
    fireEvent.keyDown(document, { key: "a" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes when the backdrop is clicked", () => {
    const { container } = render(<Harness />);
    open();
    fireEvent.click(container.querySelector(".ib-drawer__backdrop") as Element);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

});

describe("GlassDrawer focus trap", () => {
  it("skips hidden inputs, as Next.js form actions inject them", () => {
    render(
      <Harness>
        <input type="hidden" name="$ACTION_ID_1" />
        <input aria-label="Name" />
        <input type="hidden" name="$ACTION_ID_2" />
      </Harness>,
    );
    open();
    const name = screen.getByLabelText("Name");
    expect(document.activeElement).toBe(name);
    const close = screen.getByRole("button", { name: "Close" });
    fireEvent.keyDown(name, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(name);
  });

  it("wraps Tab and Shift+Tab inside the drawer", () => {
    render(
      <Harness>
        <input aria-label="Name" />
        <input aria-label="Email" />
      </Harness>,
    );
    open();
    const close = screen.getByRole("button", { name: "Close" });
    const email = screen.getByLabelText("Email");

    email.focus();
    fireEvent.keyDown(email, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(email);

    screen.getByLabelText("Name").focus();
    const prevented = !fireEvent.keyDown(document, { key: "Tab" });
    expect(prevented).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    const backward = !fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(backward).toBe(false);
  });

  it("pulls focus back in when it sits outside the drawer", () => {
    render(<Harness />);
    open();
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });
});
