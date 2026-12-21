import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ListDetail } from "./list-detail";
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

function view(list: readonly Item[] = items, form = true) {
  return render(
    <ListDetail
      tab="things"
      param="thing"
      label="Things"
      items={list}
      empty="Nothing yet."
      newLabel="New thing"
      renderItem={(item) => item.text}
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
    </ListDetail>,
  );
}

const field = () => screen.getByLabelText("Text") as HTMLTextAreaElement;
const row = (name: RegExp) => within(screen.getByRole("list", { name: "Things" })).getByRole("button", { name });
const phone = (matches: boolean) => vi.spyOn(window, "matchMedia").mockReturnValue({ matches } as MediaQueryList);

describe("ListDetail", () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    window.history.replaceState(null, "", "/customers/1");
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    scrollIntoView.mockClear();
  });

  it("shows the empty text and a blank form while there are no items", () => {
    view([]);
    expect(screen.getByText("Nothing yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New thing" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Add thing" })).toBeTruthy();
    expect(field().value).toBe("");
  });

  it("fills the form from the clicked item, marks it and keeps it in the URL", () => {
    window.history.replaceState(null, "", "/customers/1?things=refused");
    view();
    fireEvent.click(row(/Alpha/));
    expect(field().value).toBe("Alpha");
    expect(screen.getByRole("heading", { name: "Edit a" })).toBeTruthy();
    expect(row(/Alpha/).getAttribute("aria-current")).toBe("true");
    expect(row(/Beta/).hasAttribute("aria-current")).toBe(false);
    expect(window.location.search).toBe("?tab=things&thing=a");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("goes back to a blank form for a new item, and Back restores the selection", async () => {
    view();
    fireEvent.click(row(/Alpha/));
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

  it("asks before it discards unsaved changes", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    view();
    fireEvent.click(row(/Alpha/));
    fireEvent.change(field(), { target: { value: "Changed" } });
    fireEvent.click(row(/Beta/));
    expect(field().value).toBe("Changed");
    fireEvent.click(row(/Beta/));
    expect(field().value).toContain("Beta");
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("does not count line-break style or a missing form as a change", () => {
    const confirm = vi.spyOn(window, "confirm");
    const { unmount } = view();
    fireEvent.click(row(/Beta/));
    fireEvent.click(row(/Alpha/));
    unmount();
    view(items, false);
    fireEvent.click(row(/Beta/));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("moves to the form on phones, also when the item is already selected", () => {
    phone(true);
    view();
    fireEvent.click(row(/Alpha/));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Edit a" }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    fireEvent.click(row(/Alpha/));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("lays out two columns, and one below 768px", () => {
    expect(rule(".ib-list-detail")).toContain("grid-template-columns: minmax(0, 2fr) minmax(0, 3fr)");
    expect(css).toMatch(/@media \(max-width: 767px\) \{\s*\.ib-list-detail \{\s*grid-template-columns: minmax\(0, 1fr\)/);
    expect(rule('.ib-list-detail-item[aria-current="true"]')).toContain("var(--lq-accent)");
  });
});
