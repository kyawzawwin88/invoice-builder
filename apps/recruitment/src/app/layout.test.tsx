import RootLayout, { metadata } from "./layout";

describe("recruitment entry", () => {
  it("sets the document title and language", () => {
    expect(metadata.title).toBe("Recruitment agencies | Invoice Builder");
    const html = RootLayout({ children: null });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
  });
});
