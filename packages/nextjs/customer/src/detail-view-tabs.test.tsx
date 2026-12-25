import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerDetail } from "./detail-view";
import { base } from "./detail-view-test-support";
import { EN } from "./locale-test-support";

vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));

describe("CustomerDetail tabs", () => {
  it("shows the saved details, an Edit button and its children", () => {
    render(
      <CustomerDetail locale={EN} {...base} tabs={[{ id: "extra", label: "Extra", content: <p>child</p> }]} />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acme Ltd");
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByText("ap@acme.test")).toBeTruthy();
    expect(screen.getByText(/1 Main St/).textContent).toBe("1 Main St\nLeeds LS1\nUK");
    expect(screen.getByText("GB123")).toBeTruthy();
    expect(screen.getByText("GBP")).toBeTruthy();
    expect(screen.getByText("30 days")).toBeTruthy();
    expect(screen.getByText("child")).toBeTruthy();
  });

  it("groups the saved details and the given tabs in a tab set, Details first", () => {
    render(
      <CustomerDetail locale={EN}
        {...base}
        tabs={[
          { id: "a", label: "Alpha", content: <p>alpha</p> },
          { id: "b", label: "Beta", content: <p>beta</p> },
        ]}
      />,
    );
    expect(screen.getByRole("tablist", { name: "Customer sections" })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Details", "Alpha", "Beta"]);
    expect(screen.getByRole("tab", { name: "Details" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("ap@acme.test")).toBeTruthy();
    expect(screen.getByText("alpha").closest("[role=tabpanel]")?.hasAttribute("hidden")).toBe(true);
  });

  it("selects the default tab and moves between tabs with the arrow keys", async () => {
    render(<CustomerDetail locale={EN} {...base} defaultTab="b" tabs={[{ id: "b", label: "Beta", content: <p>beta</p> }]} />);
    const beta = screen.getByRole("tab", { name: "Beta" });
    expect(beta.getAttribute("aria-selected")).toBe("true");
    beta.focus();
    fireEvent.keyDown(beta, { key: "ArrowLeft" });
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Details" }).getAttribute("aria-selected")).toBe("true"),
    );
  });

  it("keeps the open tab and what was typed in it when a refresh changes the default tab", () => {
    const tabs = [
      { id: "a", label: "Alpha", content: <input aria-label="Draft" /> },
      { id: "b", label: "Beta", content: <p>beta</p> },
    ];
    const { rerender } = render(<CustomerDetail locale={EN} {...base} defaultTab="a" tabs={tabs} />);
    fireEvent.change(screen.getByLabelText("Draft"), { target: { value: "typed" } });
    rerender(<CustomerDetail locale={EN} {...base} defaultTab="b" tabs={tabs} />);
    expect(screen.getByRole("tab", { name: "Alpha" }).getAttribute("aria-selected")).toBe("true");
    expect((screen.getByLabelText("Draft") as HTMLInputElement).value).toBe("typed");
  });
});
