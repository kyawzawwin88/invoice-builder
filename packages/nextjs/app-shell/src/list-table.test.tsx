import { render, screen } from "@testing-library/react";
import { ToolbarLink } from "./action-toolbar";
import { ListTable } from "./list-table";

describe("ListTable", () => {
  it("renders the title, actions, toolbar and body inside one labelled container", () => {
    render(
      <ListTable title="Things" actions={<ToolbarLink href="/new">New</ToolbarLink>} toolbar={<input aria-label="Find" />}>
        <table>
          <tbody>
            <tr>
              <td>row</td>
            </tr>
          </tbody>
        </table>
      </ListTable>,
    );
    const box = screen.getByRole("region", { name: "Things" });
    expect(box.classList.contains("ib-list-table")).toBe(true);
    for (const el of [
      screen.getByRole("heading", { name: "Things" }),
      screen.getByRole("link", { name: "New" }),
      screen.getByRole("textbox", { name: "Find" }),
      screen.getByRole("table"),
    ]) {
      expect(box.contains(el)).toBe(true);
    }
  });

  it("renders the actions inside a named toolbar in the header", () => {
    render(
      <ListTable title="Things" actions={<ToolbarLink href="/new">New</ToolbarLink>}>
        body
      </ListTable>,
    );
    const bar = screen.getByRole("toolbar", { name: "Things actions" });
    expect(bar.contains(screen.getByRole("link", { name: "New" }))).toBe(true);
  });

  it("omits the actions and toolbar areas when none are given", () => {
    const { container } = render(<ListTable title="Bare">body</ListTable>);
    expect(container.querySelector(".ib-list-table__actions")).toBeNull();
    expect(container.querySelector(".ib-list-table__toolbar")).toBeNull();
  });
});
