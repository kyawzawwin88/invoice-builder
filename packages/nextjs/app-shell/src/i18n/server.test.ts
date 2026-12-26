import { setLanguage } from "./actions";
import { getLanguage } from "./server";

const store = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => store }));

describe("language on the server", () => {
  it.each([
    [{ value: "my" }, "my"],
    [{ value: "xx" }, "en"],
    [undefined, "en"],
  ])("reads cookie %o as %s", async (cookie, expected) => {
    store.get.mockReturnValueOnce(cookie);
    expect(await getLanguage()).toBe(expected);
    expect(store.get).toHaveBeenLastCalledWith("ib-lang");
  });

  it("stores only a supported language", async () => {
    const options = { path: "/", maxAge: 31536000, sameSite: "lax" };
    await setLanguage("my");
    expect(store.set).toHaveBeenLastCalledWith("ib-lang", "my", options);
    await setLanguage("<script>");
    expect(store.set).toHaveBeenLastCalledWith("ib-lang", "en", options);
  });
});
