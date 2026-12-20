import { Montserrat } from "next/font/google";
import { RootDocument } from "./root-document";

const loaderOptions = vi.hoisted(() => ({ calls: [] as unknown[] }));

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

  it("renders an English html element carrying the Montserrat variable class", () => {
    const html = RootDocument({ children: "content" });
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
    expect(html.props.className).toBe("mock-montserrat-variable");
    expect(html.props.children.type).toBe("body");
    expect(html.props.children.props.children).toBe("content");
  });
});
