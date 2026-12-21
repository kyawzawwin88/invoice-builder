import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

async function open() {
  const opener = screen.getByRole("button", { name: "Open" });
  opener.focus();
  await act(async () => {
    fireEvent.click(opener);
  });
  return opener;
}

const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

describe("GlassDrawer dialog", () => {
  it("renders nothing while closed", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is a dialog named by its visible title on the default glass sheet", async () => {
    render(<Harness />);
    await open();
    const dialog = screen.getByRole("dialog", { name: "New thing" });
    expect(dialog.classList.contains("liqui-glass")).toBe(true);
    expect(screen.getByRole("heading", { name: "New thing" })).toBeTruthy();
  });

  it("starts on the first field, skipping hidden inputs, as Next.js form actions inject them", async () => {
    render(
      <Harness>
        <input type="hidden" name="$ACTION_ID_1" />
        <input aria-label="Name" />
      </Harness>,
    );
    await open();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Name")));
  });

  it("focuses the close button when the content has nothing focusable", async () => {
    render(<Harness>text only</Harness>);
    await open();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" })));
  });
});

describe("GlassDrawer closing", () => {
  it("closes from the close button and returns focus to the opener", async () => {
    render(<Harness />);
    const opener = await open();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await closed();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it("closes on Escape and ignores other keys", async () => {
    render(<Harness />);
    await open();
    fireEvent.keyDown(document.activeElement as Element, { key: "a" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    await closed();
  });
});
