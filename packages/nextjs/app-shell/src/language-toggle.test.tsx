import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LocaleProvider } from "./i18n/client";
import { LanguageToggle } from "./language-toggle";

const setLanguage = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("./i18n/actions", () => ({ setLanguage }));

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("LanguageToggle", () => {
  afterEach(() => setLanguage.mockClear());

  it("is a named group with each language written in itself, English on by default", () => {
    render(<LanguageToggle />);
    expect(screen.getByRole("group", { name: "Language" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "English" }).getAttribute("lang")).toBe("en");
    expect(screen.getByRole("button", { name: "မြန်မာ" }).getAttribute("lang")).toBe("my");
    expect(pressed("English")).toBe("true");
  });

  it("stores the other language once, and ignores a press on the current one", async () => {
    render(<LanguageToggle />);
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(setLanguage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "မြန်မာ" }));
    await waitFor(() => expect(setLanguage).toHaveBeenCalledExactlyOnceWith("my"));
  });

  it("shows the server's language and is named in it", () => {
    render(
      <LocaleProvider language="my" term="client">
        <LanguageToggle />
      </LocaleProvider>,
    );
    expect(screen.getByRole("group", { name: "ဘာသာစကား" })).toBeTruthy();
    expect(pressed("မြန်မာ")).toBe("true");
  });
});
