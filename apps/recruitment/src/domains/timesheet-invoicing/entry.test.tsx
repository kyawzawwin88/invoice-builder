import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the recruitment app", () => {
    expect(app.id).toBe("recruitment");
    expect(app.port).toBe(3003);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Recruitment agencies");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
