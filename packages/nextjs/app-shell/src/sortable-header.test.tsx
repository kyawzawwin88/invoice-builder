import { render, screen } from "@testing-library/react";
import { SortableHeader } from "./sortable-header";

function renderHeader(direction?: "asc" | "desc") {
  render(
    <table>
      <thead>
        <tr>
          <SortableHeader label="Name" href="/x?sort=name&dir=asc" direction={direction} />
        </tr>
      </thead>
    </table>,
  );
  return screen.getByRole("columnheader");
}

describe("SortableHeader", () => {
  it("links the label and shows no icon or aria-sort when inactive", () => {
    const th = renderHeader();
    expect(th.getAttribute("aria-sort")).toBeNull();
    expect(screen.getByRole("link", { name: "Name" }).getAttribute("href")).toBe("/x?sort=name&dir=asc");
    expect(th.querySelector(".ib-th-sort__icon")).toBeNull();
  });

  it("shows an up icon and ascending state in the same cell", () => {
    const th = renderHeader("asc");
    expect(th.getAttribute("aria-sort")).toBe("ascending");
    expect(th.querySelector(".ib-th-sort__icon")?.textContent).toBe("↑");
    expect(screen.getByRole("link").textContent).toBe("Name↑, ascending");
  });

  it("shows a down icon and descending state", () => {
    const th = renderHeader("desc");
    expect(th.getAttribute("aria-sort")).toBe("descending");
    expect(th.querySelector(".ib-th-sort__icon")?.textContent).toBe("↓");
    expect(screen.getByRole("link").textContent).toBe("Name↓, descending");
  });
});
