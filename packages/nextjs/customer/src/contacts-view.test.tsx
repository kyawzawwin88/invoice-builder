import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { findConfirmDialog, pressInDialog } from "@invoice-builder/nextjs-app-shell/vitest-confirm";
import { chooseMenuItem } from "@invoice-builder/nextjs-app-shell/vitest-menu";
import { refresh } from "@invoice-builder/nextjs-app-shell/vitest-navigation";
import { chooseOption, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { ContactForm } from "./contact-form";
import { ContactsSection } from "./contacts-view";
import { emptyContactValues, type Contact } from "./contacts";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

beforeEach(() => {
  window.history.replaceState(null, "", "/customers/1");
  refresh.mockClear();
});

const ann: Contact = { id: "c1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" };
const bob: Contact = { id: "c2", name: "Bob", email: "bob@acme.test", role: "CFO", recipient: "none" };
const noop = async () => undefined;

describe("ContactsSection", () => {
  it("explains the billing email fallback when there are no contacts", () => {
    render(<ContactsSection contacts={[]} saveAction={noop} removeAction={noop} />);
    expect(screen.getByText(/Invoice emails go to the billing email/)).toBeTruthy();
    expect(selectInput("Invoice emails").value).toBe("to");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists each contact with name, role, email and recipient kind, and adds as Not sent", () => {
    render(<ContactsSection contacts={[ann, bob]} saveAction={noop} removeAction={noop} />);
    expect(screen.getByText(/AP · ann@acme.test · To/)).toBeTruthy();
    expect(screen.getByText(/CFO · bob@acme.test · Not sent/)).toBeTruthy();
    const added = document.querySelector("#new-contact-recipient + input") as HTMLInputElement;
    expect(added.value).toBe("none");
  });

  it("fills the form from the clicked contact and saves that contact", async () => {
    const saveAction = vi.fn(async (...args: [unknown, FormData]) => ({ values: bob, saved: args.length === 2 }));
    render(<ContactsSection contacts={[ann, bob]} saveAction={saveAction} removeAction={noop} />);
    await chooseMenuItem(screen.getByRole("button", { name: /bob@acme.test/ }), "Edit");
    expect(screen.getByRole("heading", { name: "Edit Bob" })).toBeTruthy();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("bob@acme.test");
    expect(selectInput("Invoice emails").value).toBe("none");
    fireEvent.click(screen.getByRole("button", { name: "Save contact" }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(saveAction.mock.calls[0][1].get("contactId")).toBe("c2");
    fireEvent.click(screen.getByRole("button", { name: "New contact" }));
    expect(screen.getByRole("heading", { name: "Add contact" })).toBeTruthy();
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("");
  });
});

describe("ContactsSection removal", () => {
  it.each([
    ["puts it back on Undo", undefined, null],
    ["says why Undo failed", { email: "Email is taken", form: "Try again" }, "Contact Bob was not put back: Email is taken Try again"],
  ])("removes a contact by id and %s", async (_name, errors, alert) => {
    const removeAction = vi.fn(async (id: string) => void id);
    const saveAction = vi.fn(async (...args: [unknown, FormData]) => ({ values: bob, errors, saved: args.length > 2 }));
    const section = (contacts: Contact[]) => (
      <ContactsSection contacts={contacts} saveAction={saveAction} removeAction={removeAction} />
    );
    const { rerender } = render(section([ann, bob]));
    await chooseMenuItem(screen.getByRole("button", { name: /bob@acme.test/ }), "Remove");
    expect((await findConfirmDialog()).textContent).toContain("Remove Contact Bob?");
    await pressInDialog("Cancel");
    expect(removeAction).not.toHaveBeenCalled();
    await chooseMenuItem(screen.getByRole("button", { name: /bob@acme.test/ }), "Remove");
    await pressInDialog("Remove");
    await waitFor(() => expect(removeAction).toHaveBeenCalled());
    expect(removeAction.mock.calls[0][0]).toBe("c2");
    rerender(section([ann]));
    expect(screen.getByRole("status").textContent).toBe("Contact Bob removed.");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(Object.fromEntries(saveAction.mock.calls[0][1])).toEqual({
      name: "Bob",
      email: "bob@acme.test",
      role: "CFO",
      recipient: "none",
    });
    await waitFor(() => expect(screen.queryByRole("alert")?.textContent ?? null).toBe(alert));
  });

  it("says why a removal was refused", () => {
    render(<ContactsSection contacts={[ann]} saveAction={noop} removeAction={noop} removeRefused />);
    expect(screen.getByRole("alert").textContent).toMatch(/at least one contact as To/);
  });
});

describe("ContactForm", () => {
  it("shows errors beside fields and keeps entered values", async () => {
    const action = vi.fn(async (...args: [unknown, FormData]) => ({
      values: { ...emptyContactValues(), name: String(args[1].get("name")) },
      errors: { email: "Email is required", form: "Choose at least one To" },
    }));
    render(<ContactForm action={action} idPrefix="t" initial={emptyContactValues()} submitLabel="Add" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    expect(screen.getByLabelText("Email").getAttribute("aria-describedby")).toBe("t-email-error");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Typed");
  });

  it("sends the contact id when editing and announces a save", async () => {
    const action = vi.fn(async (...args: [unknown, FormData]) => ({ values: ann, saved: args.length === 2 }));
    render(<ContactForm action={action} idPrefix="t" contactId="c1" initial={ann} submitLabel="Save" />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("status")).textContent).toBe("Contact saved");
    expect(action.mock.calls[0][1].get("contactId")).toBe("c1");
  });

  it("clears the form after each added contact, with its usual recipient choice", async () => {
    const onSaved = vi.fn();
    const action = async () => ({ values: { ...emptyContactValues(), recipient: "" }, saved: true });
    render(
      <ContactForm action={action} idPrefix="t" initial={emptyContactValues()} submitLabel="Add" onSaved={onSaved} />,
    );
    for (const times of [1, 2]) {
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Cara" } });
      await chooseOption("Invoice emails", "CC");
      fireEvent.click(screen.getByRole("button", { name: "Add" }));
      await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(times));
      expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("");
      expect(selectInput("Invoice emails").value).toBe("none");
    }
  });

  it("marks a rejected recipient choice", async () => {
    const action = async () => ({ values: ann, errors: { recipient: "Choose To, CC or Not sent" } });
    render(<ContactForm action={action} idPrefix="t" initial={ann} submitLabel="Save" />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).id).toBe("t-recipient-error");
  });

  it("renders its controls on the default glass and the button in the accent", () => {
    render(<ContactForm action={async () => undefined} idPrefix="t" initial={ann} submitLabel="Save" />);
    const controls = [...screen.getAllByRole("textbox"), ...screen.getAllByRole("combobox")];
    expect(controls.length).toBe(4);
    for (const control of controls) {
      expect(control.closest(".liqui-glass")).not.toBeNull();
    }
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("bg-[var(--lq-accent)]");
  });
});
