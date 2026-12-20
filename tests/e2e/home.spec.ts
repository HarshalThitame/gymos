import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("production shell is readable without horizontal scrolling", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Business overview" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toHaveCSS("display", "grid");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});


test("themes, responsive layout and accessible chart", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ["light", "dark"]) {
    if (theme === "dark")
      await page.getByRole("button", { name: "Dark theme" }).click();
    await expect(page.locator(".shell")).toHaveAttribute("data-theme", theme);
    await expect(page.locator(".plot svg")).toHaveCSS("animation-name", "none");
    await page.screenshot({
      path: info.outputPath(theme + ".png"),
      fullPage: true,
    });
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect
      .soft(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
      .toEqual([]);
  }
  await page.getByLabel("Chart period").selectOption("Monthly");
  await page.getByText("View data").click();
  await expect(page.getByText("Jul", { exact: true })).toBeVisible();
  for (const width of [320, 360, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});

test("keyboard, form validation and temporary member list", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  const add = page.getByRole("button", { name: "Add member" });
  await add.click();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  await add.click();
  await page.getByText("Add to preview").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await page.getByLabel("Member name").fill("Sample Person");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Sample Person");
  await page.getByLabel("Search members").fill("zzzz");
  await page.getByText("Clear search").click();
  await expect(page.getByRole("table").getByText("Sample Person")).toBeVisible();
});

test("shell navigation and feedback", async ({ page, isMobile }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: isMobile ? "Open menu" : "Toggle sidebar" })
    .click();
  await page.getByRole("button", { name: "Components" }).click();
  await page.getByRole("button", { name: "Error" }).click();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("status")).toContainText("Preview updated");
});
