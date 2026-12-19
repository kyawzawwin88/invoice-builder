import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the small-business app", () => {
    expect(app.id).toBe("small-business");
    expect(app.port).toBe(3002);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Small businesses");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
