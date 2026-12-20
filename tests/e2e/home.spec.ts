import { expect, test } from "@playwright/test";

test("production shell is readable without horizontal scrolling", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "GYMOS" })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCSS("display", "grid");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
