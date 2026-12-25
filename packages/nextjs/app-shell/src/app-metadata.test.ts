import { appMetadata } from "./app-metadata";

const language = vi.hoisted(() => vi.fn());
vi.mock("./i18n/server", () => ({ getLanguage: language }));

describe("appMetadata", () => {
  it("keeps the English title and description", async () => {
    language.mockResolvedValue("en");
    const { title, description } = await appMetadata("freelancers");
    expect(title).toBe("Freelancers | Invoice Builder");
    expect(description).toBeTruthy();
  });

  it("names the app in Burmese", async () => {
    language.mockResolvedValue("my");
    expect((await appMetadata("recruitment")).title).toBe("အလုပ်ခန့်အပ်ရေး အေဂျင်စီများ | Invoice Builder");
  });
});
