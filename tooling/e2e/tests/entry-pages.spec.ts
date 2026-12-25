import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { APPS } from "./apps";

// The pressed language option is white on the liqui accent, a contrast DESIGN.md accepts. Nothing else is excluded.
const PRESSED_LANGUAGE = '[aria-label="Language"] [data-pressed]';

for (const app of APPS) {
  test.describe(app.name, () => {
    test("shows an accessible login page before anything else", async ({ page }) => {
      const response = await page.goto(`http://localhost:${app.port}/`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(`http://localhost:${app.port}/login`);

      await expect(page).toHaveTitle(`${app.name} | Invoice Builder`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");

      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page.getByRole("group", { name: "Language" })).toBeVisible();

      const results = await new AxeBuilder({ page }).exclude(PRESSED_LANGUAGE).analyze();
      expect(results.violations).toEqual([]);
    });

    test("redirects other signed-out routes to login and keeps register reachable", async ({ page }) => {
      await page.goto(`http://localhost:${app.port}/customers/new`);
      await expect(page).toHaveURL(`http://localhost:${app.port}/login`);

      const response = await page.goto(`http://localhost:${app.port}/register`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(`http://localhost:${app.port}/register`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create an account");
      await expect(page.getByRole("navigation")).toHaveCount(0);

      const results = await new AxeBuilder({ page }).exclude(PRESSED_LANGUAGE).analyze();
      expect(results.violations).toEqual([]);
    });

    test("renders sign-in in Burmese once chosen", async ({ page }) => {
      await page.goto(`http://localhost:${app.port}/login`);
      await page.getByRole("button", { name: "မြန်မာ" }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", "my");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("ဝင်ရောက်ရန်");
    });
  });
}
