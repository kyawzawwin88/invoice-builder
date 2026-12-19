import RootLayout, { metadata } from "./layout";

describe("cross-border entry", () => {
  it("sets the document title and language", () => {
    expect(metadata.title).toBe("Cross-border businesses | Invoice Builder");
    const html = RootLayout({ children: null });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
  });
});
