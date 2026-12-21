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
    expect(screen.getByRole("link", { name: "New" }).className).toContain("bg-[var(--lq-accent)]");
    expect(screen.getByRole("link", { name: "Import" }).className).not.toContain("bg-[var(--lq-accent)]");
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
    const amounts = rule(".ib-table .ib-num");
    expect(amounts).toContain("text-align: right");
    expect(amounts).toContain("font-variant-numeric: tabular-nums");
  });

  it("gives links the text colour and an underline, never the accent", () => {
    expect(rule("main a:not([class])")).toContain("color: var(--lq-text)");
    expect(rule("main a:not([class])")).toContain("text-decoration: underline");
    expect(rule(".ib-breadcrumbs__link")).toContain("color: var(--lq-text)");
  });
});
