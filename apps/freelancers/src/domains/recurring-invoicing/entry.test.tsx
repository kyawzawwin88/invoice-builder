import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the freelancers app", () => {
    expect(app.id).toBe("freelancers");
    expect(app.port).toBe(3001);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Freelancers");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
