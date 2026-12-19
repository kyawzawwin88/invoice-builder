import RootLayout, { metadata } from "./layout";

describe("b2b-services entry", () => {
  it("sets the document title and language", () => {
    expect(metadata.title).toBe("B2B service agencies | Invoice Builder");
    const html = RootLayout({ children: null });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
  });
});
