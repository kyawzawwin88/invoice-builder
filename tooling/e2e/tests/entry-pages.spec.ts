import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { APPS } from "./apps";

for (const app of APPS) {
  test.describe(app.name, () => {
    test("shows an accessible login page before anything else", async ({ page }) => {
      const response = await page.goto(`http://localhost:${app.port}/`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(`http://localhost:${app.port}/login`);

      await expect(page).toHaveTitle(`${app.name} | Invoice Builder`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");

      const nav = page.getByRole("navigation", { name: "Invoice Builder apps" });
      await expect(nav.getByRole("link")).toHaveCount(APPS.length);
      const current = nav.locator('[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(app.name);

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });

    test("redirects other signed-out routes to login and keeps register reachable", async ({ page }) => {
      await page.goto(`http://localhost:${app.port}/customers/new`);
      await expect(page).toHaveURL(`http://localhost:${app.port}/login`);

      const response = await page.goto(`http://localhost:${app.port}/register`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(`http://localhost:${app.port}/register`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create an account");
    });
  });
}
