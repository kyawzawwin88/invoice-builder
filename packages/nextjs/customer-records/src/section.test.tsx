import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { CONTRACT_AND_PROJECT_KINDS } from "./definition";
import { createRecordsSections, RecordsSection } from "./section";

const mocks = vi.hoisted(() => ({ requireSession: vi.fn() }));
vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));

const language = vi.hoisted(() => ({ value: "en" }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => language.value }));

const contract = { id: "c1", kind: "contract", values: { title: "MSA", reference: "C-1", startDate: "2026-01-01", endDate: "", value: "100" } };
const linked = { id: "p1", kind: "project", values: { name: "Site", contract: "c1", status: "Active" } };
const orphan = { id: "p2", kind: "project", values: { name: "Yard", contract: "gone", status: "Planned" } };
const unlinked = { id: "p3", kind: "project", values: { name: "Lot", contract: "", status: "Planned" } };

const list = vi.fn();
const getService = async () => ({ list }) as never;
const saveAction = vi.fn(async () => ({}));
const removeAction = vi.fn(async () => undefined);

async function show() {
  render(await RecordsSection({ customerId: "cust", kinds: CONTRACT_AND_PROJECT_KINDS, getService, saveAction, removeAction, term: "customer" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  language.value = "en";
  mocks.requireSession.mockResolvedValue({ userId: "u1" });
});

describe("RecordsSection", () => {
  it("renders nothing for a customer the user does not own", async () => {
    list.mockResolvedValue(null);
    const { container } = render(await RecordsSection({ customerId: "cust", kinds: CONTRACT_AND_PROJECT_KINDS, getService, saveAction, removeAction, term: "customer" }));
    expect(container.innerHTML).toBe("");
    expect(list).toHaveBeenCalledWith("u1", "cust");
  });

  it("says when a kind has no records and offers the add forms", async () => {
    list.mockResolvedValue({ contract: [], project: [] });
    await show();
    expect(screen.getByText("No contracts yet.")).toBeTruthy();
    expect(screen.getByText("No projects yet.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add contract" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add project" })).toBeTruthy();
    expect((document.querySelector("#new-project-status + input") as HTMLInputElement).value).toBe("Planned");
  });

  it("lists records with their values, showing a linked contract by its title", async () => {
    list.mockResolvedValue({ contract: [contract], project: [linked, orphan, unlinked] });
    await show();
    expect(screen.getByText("Title: MSA · Reference: C-1 · Start date: 2026-01-01 · Value: 100")).toBeTruthy();
    expect(screen.getByText("Name: Site · Contract: MSA · Status: Active")).toBeTruthy();
    expect(screen.getByText("Name: Yard · Contract: gone · Status: Planned")).toBeTruthy();
    expect(screen.getByText("Name: Lot · Status: Planned")).toBeTruthy();
    expect(screen.getByText("Edit contract")).toBeTruthy();
  });

  it("removes a record by kind and id for the customer", async () => {
    list.mockResolvedValue({ contract: [contract], project: [] });
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Remove contract MSA" }));
    expect((await findConfirmDialog()).textContent).toContain("Remove contract MSA?");
    await pressInDialog("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(removeAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove contract MSA" }));
    await pressInDialog("Remove");
    await waitFor(() => expect(removeAction).toHaveBeenCalled());
    expect(removeAction.mock.calls[0].slice(0, 3)).toEqual(["cust", "contract", "c1"]);
  });

  it("binds the customer and kind into the save action", async () => {
    list.mockResolvedValue({ contract: [], project: [] });
    await show();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "MSA" } });
    fireEvent.click(screen.getByRole("button", { name: "Add contract" }));
    await waitFor(() => expect(saveAction).toHaveBeenCalled());
    expect(saveAction.mock.calls[0].slice(0, 2)).toEqual(["cust", "contract"]);
  });
});

describe("RecordsSection in other words", () => {
  it("renders in Burmese for a client app, keeping stored values in the form", async () => {
    language.value = "my";
    list.mockResolvedValue({ contract: [contract], project: [linked] });
    await show();
    expect(screen.getByRole("heading", { name: "စာချုပ်များ" })).toBeTruthy();
    expect(screen.getByText("အမည်: Site · စာချုပ်: MSA · အခြေအနေ: လုပ်ဆောင်နေသည်")).toBeTruthy();
    expect(screen.getByRole("button", { name: "စာချုပ် MSA ကို ဖယ်ရှားမည်" })).toBeTruthy();
    expect((document.querySelector("#new-project-status + input") as HTMLInputElement).value).toBe("Planned");
  });

  it("says client in a client app", async () => {
    list.mockResolvedValue({ contract: [contract], project: [] });
    const section = createRecordsSections(CONTRACT_AND_PROJECT_KINDS, getService, { saveAction, removeAction }, "client")("cust");
    const props = (section as { props: Parameters<typeof RecordsSection>[0] }).props;
    render(await RecordsSection(props));
    fireEvent.click(screen.getByRole("button", { name: "Remove contract MSA" }));
    expect((await findConfirmDialog()).textContent).toContain("It is removed from this client.");
  });
});

describe("createRecordsSections", () => {
  it("returns a customer section element for the workspace hook", () => {
    const section = createRecordsSections(CONTRACT_AND_PROJECT_KINDS, getService, { saveAction, removeAction }, "customer")("cust");
    expect((section as { props: { customerId: string } }).props.customerId).toBe("cust");
  });
});
