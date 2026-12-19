import { render, screen } from "@testing-library/react";
import RootLayout, { metadata } from "./layout";
import Page from "./page";

describe("recruitment entry", () => {
  it("renders the shell with this app marked current and one h1", () => {
    render(<Page />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const current = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Recruitment agencies"]);
  });

  it("sets the document title and language", () => {
    expect(metadata.title).toBe("Recruitment agencies | Invoice Builder");
    const html = RootLayout({ children: null });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
  });
});
