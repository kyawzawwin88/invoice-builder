import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { escapeDialog, findConfirmDialog, pressInDialog } from "../vitest.confirm";
import { chooseMenuItem } from "../vitest.menu";
import { ListDetail, type ListDetailProps } from "./list-detail";
import { css, rule } from "./styles-test-helpers";

vi.mock("next/navigation", () => import("../vitest.navigation"));

interface Item {
  id: string;
  text: string;
}
const items: Item[] = [
  { id: "a", text: "Alpha" },
  { id: "b", text: "Beta\r\nsecond line" },
];

const removeAction = vi.fn(async (id: string) => void id);
const restore = vi.fn(async (item: Item): Promise<string | undefined> => void item);

function page(list: readonly Item[] = items, form = true, removal: Partial<ListDetailProps<Item>> = { restore }) {
  return (
    <ListDetail
      tab="things"
      param="thing"
      label="Things"
      items={list}
      empty="Nothing yet."
      newLabel="New thing"
      renderItem={(item) => item.text}
      removeAction={removeAction}
      {...removal}
      nameOf={(item) => `Thing ${item.id}`}
      titleOf={(item) => (item ? `Edit ${item.id}` : "Add thing")}
      valuesOf={(item) => ({ text: item?.text ?? "" })}
    >
      {(item) =>
        form ? (
          <form>
            <textarea aria-label="Text" name="text" defaultValue={item?.text ?? ""} />
          </form>
        ) : null
      }
    </ListDetail>
  );
}
const view = (list?: readonly Item[], form?: boolean) => render(page(list, form));

const field = () => screen.getByLabelText("Text") as HTMLTextAreaElement;
const row = (name: RegExp) => within(screen.getByRole("list", { name: "Things" })).getByRole("button", { name });
const phone = (matches: boolean) => vi.spyOn(window, "matchMedia").mockReturnValue({ matches } as MediaQueryList);

const left = [items[1]];

/** Removes Alpha and shows the page as the server sends it back. */
async function removeAlpha() {
  const { rerender } = view();
  await chooseMenuItem(row(/Alpha/), "Edit");
  await chooseMenuItem(row(/Alpha/), "Remove");
  expect((await findConfirmDialog()).textContent).toContain("You can undo this right after.");
  await pressInDialog("Remove");
  await waitFor(() => expect(removeAction).toHaveBeenCalled());
  expect(removeAction.mock.calls[0][0]).toBe("a");
  expect(screen.queryByRole("status")).toBeNull();
  rerender(page(left));
}

const scrollIntoView = vi.fn();

beforeEach(() => {
  window.history.replaceState(null, "", "/customers/1");
  Element.prototype.scrollIntoView = scrollIntoView;
  removeAction.mockClear();
  restore.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  scrollIntoView.mockClear();
});

describe("ListDetail selection", () => {
  it("shows the empty text and a blank form while there are no items", () => {
    view([]);
    expect(screen.getByText("Nothing yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New thing" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Add thing" })).toBeTruthy();
    expect(field().value).toBe("");
  });

  it("fills the form from the clicked item, marks it and keeps it in the URL", async () => {
    window.history.replaceState(null, "", "/customers/1?things=refused");
    view();
    await chooseMenuItem(row(/Alpha/), "Edit");
    expect(field().value).toBe("Alpha");
    expect(screen.getByRole("heading", { name: "Edit a" })).toBeTruthy();
    expect(row(/Alpha/).getAttribute("aria-current")).toBe("true");
    expect(row(/Beta/).hasAttribute("aria-current")).toBe(false);
    expect(window.location.search).toBe("?tab=things&thing=a");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("goes back to a blank form for a new item, and Back restores the selection", async () => {
    view();
    await chooseMenuItem(row(/Alpha/), "Edit");
    fireEvent.click(screen.getByRole("button", { name: "New thing" }));
    expect(field().value).toBe("");
    expect(window.location.search).toBe("?tab=things");
    act(() => window.history.back());
    await waitFor(() => expect(field().value).toBe("Alpha"));
  });

  it("opens the item in the URL and ignores one that no longer exists", () => {
    window.history.replaceState(null, "", "/customers/1?thing=b");
    const { unmount } = view();
    expect(screen.getByRole("heading", { name: "Edit b" })).toBeTruthy();
    unmount();
    window.history.replaceState(null, "", "/customers/1?thing=gone");
    view();
    expect(screen.getByRole("heading", { name: "Add thing" })).toBeTruthy();
  });
});

describe("ListDetail unsaved changes", () => {
  it("asks before it discards unsaved changes", async () => {
    view();
    await chooseMenuItem(row(/Alpha/), "Edit");
    fireEvent.change(field(), { target: { value: "Changed" } });
    await chooseMenuItem(row(/Beta/), "Edit");
    expect((await findConfirmDialog()).textContent).toContain("Discard unsaved changes?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(field().value).toBe("Changed");
    await chooseMenuItem(row(/Beta/), "Edit");
    await escapeDialog();
    expect(field().value).toBe("Changed");
    await chooseMenuItem(row(/Beta/), "Edit");
    await pressInDialog("Discard");
    expect(field().value).toContain("Beta");
  });

  it("does not count line-break style or a missing form as a change", async () => {
    const { unmount } = view();
    await chooseMenuItem(row(/Beta/), "Edit");
    await chooseMenuItem(row(/Alpha/), "Edit");
    unmount();
    view(items, false);
    await chooseMenuItem(row(/Beta/), "Edit");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("ListDetail item actions", () => {
  it("lists a row's own actions between Edit and Remove", async () => {
    const chosen = vi.fn();
    render(page(items, true, { itemActions: (item) => [{ label: `Archive ${item.id}`, onSelect: () => chosen(item.id) }] }));
    await act(async () => fireEvent.click(row(/Alpha/)));
    const labels = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(labels).toEqual(["Edit", "Archive a", "Remove"]);
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Archive a" })));
    expect(chosen).toHaveBeenCalledExactlyOnceWith("a");
    expect(window.location.search).toBe("");
  });
});

describe("ListDetail on phones", () => {
  it("moves to the form on phones, also when the item is already selected", async () => {
    phone(true);
    view();
    await chooseMenuItem(row(/Alpha/), "Edit");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Edit a" }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    await chooseMenuItem(row(/Alpha/), "Edit");
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("does nothing until the user picks from the item's menu", async () => {
    view();
    await act(async () => fireEvent.click(row(/Alpha/)));
    expect(await screen.findByRole("menuitem", { name: "Remove" })).toBeTruthy();
    expect(window.location.search).toBe("");
    expect(field().value).toBe("");
  });

  it("lays out two columns, and one below 768px", () => {
    expect(rule(".ib-list-detail")).toContain("grid-template-columns: minmax(0, 2fr) minmax(0, 3fr)");
    expect(css).toMatch(/@media \(max-width: 767px\) \{\s*\.ib-list-detail \{\s*grid-template-columns: minmax\(0, 1fr\)/);
    expect(rule('.ib-list-detail-item[aria-current="true"]')).toContain("var(--lq-accent)");
  });
});

describe("ListDetail removal", () => {
  it("clears the selection from the URL, confirms and keeps the focus in the section", async () => {
    await removeAlpha();
    expect(window.location.search).toBe("");
    expect(screen.getByRole("status").textContent).toBe("Thing a removed.");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Add thing" }));
  });

  it("restores the removed item on Undo", async () => {
    await removeAlpha();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(restore).toHaveBeenCalledExactlyOnceWith(items[0]);
  });
});

describe("ListDetail removal questions", () => {
  it("asks first and offers no Undo for an item that cannot be put back", async () => {
    const removal = { removeQuestion: (item: Item) => `Stop ${item.id}?` };
    const { rerender } = render(page(items, true, removal));
    await chooseMenuItem(row(/Alpha/), "Remove");
    const dialog = await findConfirmDialog();
    expect(dialog.textContent).toContain("Remove Thing a?");
    expect(dialog.textContent).toContain("Stop a?");
    await pressInDialog("Cancel");
    expect(removeAction).not.toHaveBeenCalled();
    await chooseMenuItem(row(/Alpha/), "Remove");
    await pressInDialog("Remove");
    await waitFor(() => expect(removeAction).toHaveBeenCalled());
    rerender(page(left, true, removal));
    expect(screen.getByRole("status").textContent).toBe("Thing a removed.");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("says when a removal cannot be undone", async () => {
    render(page(items, true, {}));
    await chooseMenuItem(row(/Alpha/), "Remove");
    expect((await findConfirmDialog()).textContent).toContain("This cannot be undone.");
    await escapeDialog();
    expect(removeAction).not.toHaveBeenCalled();
  });

  it("keeps the item when the user will not lose unsaved changes", async () => {
    view();
    fireEvent.change(field(), { target: { value: "Draft" } });
    await chooseMenuItem(row(/Alpha/), "Remove");
    expect((await findConfirmDialog()).textContent).toContain("Your unsaved changes will be discarded.");
    await pressInDialog("Cancel");
    expect(removeAction).not.toHaveBeenCalled();
    expect(field().value).toBe("Draft");
  });
});
