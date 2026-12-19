import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the subcontractors app", () => {
    expect(app.id).toBe("subcontractors");
    expect(app.port).toBe(3005);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Subcontractors");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
