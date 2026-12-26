import { RootDocument } from "@invoice-builder/nextjs-app-shell/root-document";
import RootLayout, { generateMetadata } from "./layout";

vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

vi.mock("next/font/google", () => ({ Montserrat: () => ({ variable: "montserrat-variable" }), Noto_Sans_Myanmar: () => ({ variable: "myanmar-variable" }) }));

describe("cross-border entry", () => {
  it("sets the document title and uses the shared root document", async () => {
    const metadata = await generateMetadata();
    expect(metadata.title).toBe("Cross-border businesses | Invoice Builder");
    const root = RootLayout({ children: null });
    expect(root.type).toBe(RootDocument);
    expect(root.props.term).toBe("customer");
  });
});
