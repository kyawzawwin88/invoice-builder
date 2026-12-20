import { RootDocument } from "@invoice-builder/nextjs-app-shell/root-document";
import RootLayout, { metadata } from "./layout";

vi.mock("next/font/google", () => ({ Montserrat: () => ({ variable: "montserrat-variable" }) }));

describe("recruitment entry", () => {
  it("sets the document title and uses the shared root document", () => {
    expect(metadata.title).toBe("Recruitment agencies | Invoice Builder");
    expect(RootLayout({ children: null }).type).toBe(RootDocument);
  });
});
