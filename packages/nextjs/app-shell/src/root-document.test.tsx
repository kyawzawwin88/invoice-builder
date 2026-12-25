import { Montserrat } from "next/font/google";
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
}));

describe("RootDocument", () => {
  it("requests the latin subset with swap display and the --font-montserrat variable", () => {
    expect(Montserrat).toBeTypeOf("function");
    expect(loaderOptions.calls).toEqual([
      { subsets: ["latin"], display: "swap", variable: "--font-montserrat" },
    ]);
  });

  it.each(["en", "my"])("renders a %s html element and hands the language and term to the client", async (chosen) => {
    language.value = chosen;
    const html = await RootDocument({ term: "client", children: "content" });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe(chosen);
    expect(html.props.className).toBe("mock-montserrat-variable");
    expect(html.props.children.type).toBe("body");
    const provider = html.props.children.props.children;
    expect(provider.type).toBe(LocaleProvider);
    expect(provider.props).toEqual({ language: chosen, term: "client", children: "content" });
  });
});
