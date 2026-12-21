import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { chooseMenuItem } from "../vitest.menu";
import { RemovableItemMenu, RemovedToast } from "./removable-item";

describe("RemovableItemMenu", () => {
  it("sends the removal as a form", async () => {
    let finish = () => {};
    const removeAction = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const onRemove = vi.fn();
    render(
      <RemovableItemMenu items={[{ label: "Open", href: "/open" }]} removeAction={removeAction} onRemove={onRemove}>
        VIP
      </RemovableItemMenu>,
    );
    const trigger = screen.getByRole("button", { name: "VIP" });
    await chooseMenuItem(trigger, "Remove");
    expect(onRemove).toHaveBeenCalledOnce();
    expect(removeAction).toHaveBeenCalledOnce();
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    finish();
    await waitFor(() => expect(trigger.getAttribute("aria-disabled")).not.toBe("true"));
  });

  it("opens from a native button when given one", () => {
    render(
      <RemovableItemMenu items={[]} removeAction={async () => {}} onRemove={() => {}} trigger={<button type="button" className="row" />}>
        Ann
      </RemovableItemMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Ann" });
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger.className).toBe("row");
  });
});

describe("RemovedToast", () => {
  it("offers Undo only once, so the item is not added twice", async () => {
    let finish: (error?: string) => void = () => {};
    const restore = vi.fn(() => new Promise<string | undefined>((resolve) => (finish = resolve)));
    const onDone = vi.fn();
    render(<RemovedToast name="Note" restore={restore} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).toBeNull());
    expect(onDone).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(restore).toHaveBeenCalledOnce();
  });

  it("says why an item was not put back", async () => {
    render(<RemovedToast name="Note" restore={async () => "Try again"} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Note was not put back: Try again");
  });
});
