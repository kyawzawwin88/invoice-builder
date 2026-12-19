import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the cross-border app", () => {
    expect(app.id).toBe("cross-border");
    expect(app.port).toBe(3006);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cross-border businesses");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
