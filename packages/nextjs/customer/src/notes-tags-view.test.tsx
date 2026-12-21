import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { refresh } from "@invoice-builder/nextjs-app-shell/vitest-navigation";
import { NotesSection } from "./notes-view";
import type { Note } from "./notes-tags";
import { TagsSection } from "./tags-view";
import { TextForm } from "./text-form";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

beforeEach(() => {
  window.history.replaceState(null, "", "/customers/1");
  refresh.mockClear();
});

const noop = async () => undefined;
const created = new Date("2026-03-01T00:00:00Z");
const note: Note = { id: "n1", text: "Prefers email", createdAt: created, updatedAt: created };
const edited: Note = { ...note, id: "n2", text: "Net 45", updatedAt: new Date("2026-03-05T00:00:00Z") };

describe("NotesSection", () => {
  it("says internal only and shows the empty state with an add form", () => {
    render(<NotesSection notes={[]} saveAction={noop} removeAction={noop} />);
    expect(screen.getByText(/Internal only/)).toBeTruthy();
    expect(screen.getByText("No notes yet.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add note" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists notes with dates, shows edits, and edits the clicked note", async () => {
    const saveAction = vi.fn(async (...args: [unknown, FormData]) => ({ value: "Net 45", saved: args.length === 2 }));
    render(<NotesSection notes={[note, edited]} saveAction={saveAction} removeAction={noop} />);
    expect(screen.getAllByText("Prefers email").length).toBeGreaterThan(0);
    expect(screen.getByText("Added Mar 1, 2026")).toBeTruthy();
    expect(screen.getByText("Added Mar 1, 2026, edited Mar 5, 2026")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Net 45/ }));
    expect((screen.getByLabelText("Note") as HTMLTextAreaElement).value).toBe("Net 45");
    expect(screen.getByRole("button", { name: "Remove note: Net 45" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("Note saved")).toBeTruthy();
    expect(saveAction.mock.calls[0][1].get("noteId")).toBe("n2");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("submits a removal with the note id and flags a conflict", async () => {
    const removeAction = vi.fn<(id: string) => Promise<undefined>>(async () => undefined);
    render(<NotesSection notes={[note]} saveAction={noop} removeAction={removeAction} removeConflict />);
    expect(screen.getByRole("alert").textContent).toMatch(/changed while you were editing/);
    fireEvent.click(screen.getByRole("button", { name: /^Prefers email/ }));
    fireEvent.click(screen.getByRole("button", { name: /Remove note/ }));
    await waitFor(() => expect(removeAction).toHaveBeenCalled());
    expect(removeAction.mock.calls[0][0]).toBe("n1");
  });
});

describe("TagsSection", () => {
  it("shows the empty state and suggests tags the customer lacks", () => {
    const { container } = render(
      <TagsSection tags={["VIP"]} suggestions={["vip", "Late"]} addAction={noop} removeAction={noop} />,
    );
    expect(Array.from(container.querySelectorAll("datalist option")).map((o) => o.getAttribute("value"))).toEqual(["Late"]);
    expect(screen.getByRole("link", { name: "VIP" }).getAttribute("href")).toBe("/customers?tag=VIP");
  });

  it("shows an empty state with no tags and no suggestion list", () => {
    const { container } = render(<TagsSection tags={[]} suggestions={[]} addAction={noop} removeAction={noop} />);
    expect(screen.getByText("No tags yet.")).toBeTruthy();
    expect(container.querySelector("datalist")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("submits a removal with the tag and flags a conflict", async () => {
    const removeAction = vi.fn<(tag: string) => Promise<undefined>>(async () => undefined);
    render(<TagsSection tags={["VIP"]} suggestions={[]} addAction={noop} removeAction={removeAction} removeConflict />);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove tag VIP" }));
    await waitFor(() => expect(removeAction).toHaveBeenCalled());
    expect(removeAction.mock.calls[0][0]).toBe("VIP");
  });
});

describe("TextForm", () => {
  const props = {
    name: "tag",
    label: "Add tag",
    initial: "",
    idPrefix: "t",
    submitLabel: "Add",
    savedLabel: "Added",
  };

  it("shows the server error on the field and then the saved notice", async () => {
    const action = vi
      .fn<(s: unknown, f: FormData) => Promise<{ error?: string; value: string; saved?: boolean }>>()
      .mockResolvedValueOnce({ error: "Tag is required", value: "" })
      .mockResolvedValueOnce({ saved: true, value: "" });
    render(<TextForm {...props} action={action} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Tag is required");
    expect(screen.getByLabelText("Add tag").getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Added")).toBeTruthy();
  });

  it("renders a textarea with a hidden id when asked", () => {
    const { container } = render(
      <TextForm {...props} name="text" label="Note" initial="hello" multiline hiddenId={{ name: "noteId", value: "n9" }} action={noop} />,
    );
    expect((screen.getByLabelText("Note") as HTMLTextAreaElement).value).toBe("hello");
    expect(container.querySelector("textarea")).toBeTruthy();
    expect((container.querySelector('input[name="noteId"]') as HTMLInputElement).value).toBe("n9");
  });
});
