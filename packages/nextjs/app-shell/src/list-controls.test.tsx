import { render, screen } from "@testing-library/react";
import { ActionToolbar, ToolbarLink } from "./action-toolbar";
import { SortableHeader } from "./sortable-header";
import { rule } from "./styles-test-helpers";

describe("list controls", () => {
  it("fills only the primary toolbar action with the accent", () => {
    render(
      <ActionToolbar label="Things actions">
        <ToolbarLink href="/new" primary>
          New
        </ToolbarLink>
        <ToolbarLink href="/import">Import</ToolbarLink>
      </ActionToolbar>,
    );
    expect(screen.getByRole("link", { name: "New" }).dataset.primary).toBe("true");
    expect(screen.getByRole("link", { name: "Import" }).dataset.primary).toBeUndefined();
    expect(rule('.ib-action-toolbar__link[data-primary="true"]')).toContain("background: var(--lq-accent)");
  });

  it("right-aligns amounts and their header", () => {
    render(
      <table>
        <thead>
          <tr>
            <SortableHeader label="Due" href="/x" numeric />
          </tr>
        </thead>
      </table>,
    );
    expect(screen.getByRole("columnheader", { name: "Due" }).className).toBe("ib-num");
    const amounts = rule(".ib-list-table .ib-table .ib-num");
    expect(amounts).toContain("text-align: right");
    expect(amounts).toContain("font-variant-numeric: tabular-nums");
  });

  it("colours list links with the accent instead of the browser default", () => {
    expect(rule(".ib-list-table :is(.ib-table tbody, .ib-empty p, .ib-list-summary) a")).toContain("color: var(--lq-accent)");
  });
});
