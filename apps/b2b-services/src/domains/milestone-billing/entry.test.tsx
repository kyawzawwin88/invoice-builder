import { render, screen } from "@testing-library/react";
import { app, EntryContent } from "./entry";

describe("EntryContent", () => {
  it("identifies the b2b-services app", () => {
    expect(app.id).toBe("b2b-services");
    expect(app.port).toBe(3004);
  });

  it("renders the app name as h1 with its primary use case", () => {
    render(<EntryContent />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("B2B service agencies");
    expect(screen.getByText(app.useCase)).toBeTruthy();
  });
});
