import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import type { ComponentProps } from "react";
import { TagsSection } from "./tags-view";

const mocks = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => mocks }));

const noop = async () => undefined;
type Props = ComponentProps<typeof TagsSection>;
const section = (props: Partial<Props>) => (
  <TagsSection tags={["VIP", "Late"]} suggestions={[]} addAction={noop} removeAction={noop} {...props} />
);

async function openMenu(tag: string) {
  const trigger = screen.getByRole("button", { name: tag });
  await act(async () => {
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(trigger);
  });
  return screen.findByRole("menu", { name: tag });
}

/** Removes VIP and shows the page as the server sends it back. */
async function removeVip(props: Partial<Props> = {}) {
  const removeAction = vi.fn<(tag: string) => Promise<void>>(noop);
  const view = render(section({ ...props, removeAction }));
  await openMenu("VIP");
  fireEvent.click(screen.getByRole("menuitem", { name: "Remove" }));
  expect((await findConfirmDialog()).textContent).toContain("Remove tag VIP?");
  expect(removeAction).not.toHaveBeenCalled();
  await pressInDialog("Remove");
  await waitFor(() => expect(removeAction).toHaveBeenCalled());
  expect(removeAction.mock.calls[0][0]).toBe("VIP");
  expect(screen.queryByText("Tag VIP removed.")).toBeNull();
  await act(async () => view.rerender(section({ ...props, removeAction, tags: ["Late"] })));
  expect(screen.getByRole("status").textContent).toBe("Tag VIP removed.");
}

beforeEach(() => mocks.refresh.mockClear());

describe("TagsSection", () => {
  it("suggests only the tags the customer lacks", () => {
    const { container } = render(section({ tags: ["VIP"], suggestions: ["vip", "Late"] }));
    expect(Array.from(container.querySelectorAll("datalist option")).map((o) => o.getAttribute("value"))).toEqual(["Late"]);
  });

  it("shows an empty state with no tags and no suggestion list", () => {
    const { container } = render(section({ tags: [] }));
    expect(screen.getByText("No tags yet.")).toBeTruthy();
    expect(container.querySelector("datalist")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("flags a removal that was refused", () => {
    render(section({ removeConflict: true }));
    expect(screen.getByRole("alert").textContent).toMatch(/changed while you were editing/);
  });

  it("opens a menu that links to the customers with the tag", async () => {
    render(section({ tags: ["R&D"] }));
    await openMenu("R&D");
    expect(screen.getByRole("menuitem", { name: "Filter customers" }).getAttribute("href")).toBe("/customers?tag=R%26D");
  });

  it("confirms a removal, keeps the focus in the section and can be dismissed", async () => {
    await removeVip();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Tags" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("puts a removed tag back on Undo and refreshes the page", async () => {
    const addAction = vi.fn(async (...args: [unknown, FormData]) => ({ value: "", saved: args.length === 2 }));
    await removeVip({ addAction });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(addAction.mock.calls[0][1].get("tag")).toBe("VIP");
    await waitFor(() => expect(screen.queryByText("Tag VIP removed.")).toBeNull());
  });

  it("says so when Undo fails", async () => {
    await removeVip({ addAction: async () => ({ value: "VIP", error: "Try again" }) });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect((await screen.findByRole("alert")).textContent).toContain("VIP was not put back: Try again");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
