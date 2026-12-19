import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { APPS } from "./apps";

for (const app of APPS) {
  test.describe(app.name, () => {
    test("serves an accessible entry page", async ({ page }) => {
      const response = await page.goto(`http://localhost:${app.port}/`);
      expect(response?.status()).toBe(200);

      await expect(page).toHaveTitle(`${app.name} | Invoice Builder`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.name);
      await expect(page.getByText(app.useCase, { exact: true })).toBeVisible();

      const nav = page.getByRole("navigation", { name: "Invoice Builder apps" });
      await expect(nav.getByRole("link")).toHaveCount(APPS.length);
      const current = nav.locator('[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(app.name);

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  });
}
