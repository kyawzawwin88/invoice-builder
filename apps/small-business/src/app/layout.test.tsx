import RootLayout, { metadata } from "./layout";

describe("small-business entry", () => {
  it("sets the document title and language", () => {
    expect(metadata.title).toBe("Small businesses | Invoice Builder");
    const html = RootLayout({ children: null });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
  });
});
