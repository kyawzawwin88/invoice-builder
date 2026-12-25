import { Montserrat, Noto_Sans_Myanmar } from "next/font/google";
import { LocaleProvider } from "./i18n/client";
import { RootDocument } from "./root-document";

const loaderOptions = vi.hoisted(() => ({ calls: [] as unknown[] }));

const language = vi.hoisted(() => ({ value: "en" }));

vi.mock("./i18n/server", () => ({ getLanguage: async () => language.value }));

vi.mock("next/font/google", () => ({
  Montserrat: (options: unknown) => {
    loaderOptions.calls.push(options);
    return { variable: "mock-montserrat-variable" };
  },
  Noto_Sans_Myanmar: (options: unknown) => {
    loaderOptions.calls.push(options);
    return { variable: "mock-myanmar-variable" };
  },
}));

describe("RootDocument", () => {
  it("requests Montserrat in latin, and the Myanmar font without a preload", () => {
    expect([Montserrat, Noto_Sans_Myanmar].map((font) => typeof font)).toEqual(["function", "function"]);
    expect(loaderOptions.calls).toEqual([
      { subsets: ["latin"], display: "swap", variable: "--font-montserrat" },
      {
        subsets: ["myanmar"],
        weight: ["400", "500", "600", "700"],
        display: "swap",
        preload: false,
        variable: "--font-myanmar",
      },
    ]);
  });

  it.each(["en", "my"])("renders a %s html element and hands the language and term to the client", async (chosen) => {
    language.value = chosen;
    const html = await RootDocument({ term: "client", children: "content" });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe(chosen);
    expect(html.props.className).toBe("mock-montserrat-variable mock-myanmar-variable");
    expect(html.props.children.type).toBe("body");
    const provider = html.props.children.props.children;
    expect(provider.type).toBe(LocaleProvider);
    expect(provider.props).toEqual({ language: chosen, term: "client", children: "content" });
  });
});
