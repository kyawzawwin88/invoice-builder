import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { CustomerFormState } from "./actions";
import { customer } from "./detail-view-test-support";
import { EditCustomer } from "./edit-customer";
import { readFields } from "./validation";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

type Action = (state: CustomerFormState, data: FormData) => Promise<CustomerFormState>;
const save: Action = async (_state, data) => ({ values: readFields(data), saved: true });
const taxIdCheck = { status: "not_checked", checkedAt: null } as const;

function view(action: Action = save) {
  render(<EditCustomer action={action} customer={customer} taxIdCheck={taxIdCheck} />);
}
const editButton = () => document.getElementById("edit-customer") as HTMLElement;
const open = () => act(async () => fireEvent.click(editButton()));
const click = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
const rename = (value: string) => fireEvent.change(screen.getByLabelText("Name (required)"), { target: { value } });
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

beforeEach(() => window.history.replaceState(null, "", "/customers/abc?tab=notes"));
afterEach(() => vi.restoreAllMocks());

describe("EditCustomer drawer", () => {
  it("opens over the page with the customer's own fields and keeps itself in the URL", async () => {
    view();
    expect(screen.queryByRole("dialog")).toBeNull();
    await open();
    expect(screen.getByRole("dialog", { name: "Edit customer" })).toBeTruthy();
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Acme Ltd");
    expect(screen.queryByRole("tab")).toBeNull();
    expect(window.location.search).toBe("?tab=notes&edit=1");
  });

  it("opens from a link and returns the focus to Edit after Cancel", async () => {
    window.history.replaceState(null, "", "/customers/abc?edit=1");
    view();
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await click("Cancel");
    await closed();
    await waitFor(() => expect(document.activeElement).toBe(editButton()));
    expect(window.location.search).toBe("");
  });

  it("asks before it discards changes, also on Escape", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    view();
    await open();
    rename("Typed");
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    expect(confirm).toHaveBeenCalledWith("Discard your unsaved changes?");
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("Typed");
    await click("Cancel");
    await closed();
    expect(window.location.search).toBe("?tab=notes");
  });
});

describe("EditCustomer saving", () => {
  it("closes without a question and confirms the save until it is dismissed", async () => {
    const confirm = vi.spyOn(window, "confirm");
    view();
    await open();
    rename("New name");
    await click("Save customer");
    await closed();
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Customer saved.");
    await click("Dismiss");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stays open with the error and what was typed", async () => {
    view(async (_state, data) => ({ values: readFields(data), errors: { name: "Name is required" } }));
    await open();
    rename("");
    await click("Save customer");
    expect(await screen.findByText("Name is required")).toBeTruthy();
    expect((screen.getByLabelText("Name (required)") as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
