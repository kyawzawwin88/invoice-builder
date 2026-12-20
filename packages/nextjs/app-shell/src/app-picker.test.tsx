import { render, screen, within } from "@testing-library/react";
import { AppSelection } from "./app-picker";
import { APP_LIST } from "./catalog";

const action = async () => {};

describe("AppSelection", () => {
  it("renders one button per app", () => {
    render(<AppSelection action={action} />);
    expect(screen.getAllByRole("button")).toHaveLength(APP_LIST.length);
  });

  it("lists every app with its use case", () => {
    render(<AppSelection action={action} />);
    expect(screen.getByRole("heading", { name: "Choose your app" })).toBeTruthy();
    const tiles = screen.getAllByRole("button");
    for (const [index, app] of APP_LIST.entries()) {
      const tile = tiles[index];
      expect(tile.getAttribute("value")).toBe(app.id);
      expect(within(tile).getByText(app.name)).toBeTruthy();
      expect(within(tile).getByText(app.useCase)).toBeTruthy();
    }
  });
});
