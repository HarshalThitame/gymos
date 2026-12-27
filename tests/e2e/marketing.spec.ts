import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

test("marketing desk, calculator, pricing and owner signup", async ({
  page,
  baseURL,
}, info) => {
  const url = new URL("/", baseURL);
  url.hostname = "www.localhost";
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url.href);
  const brand = page.getByRole("link", { name: "GYMCREST", exact: true });
  await expect(brand.locator("svg")).toBeVisible();
  await expect(page).toHaveTitle(/GYMCREST/);
  await page.getByRole("button", { name: "Renewals" }).click();
  await expect(page.getByText("See who expires next")).toBeVisible();
  await page.getByLabel(/Extra renewals/).fill("0");
  await expect(page.getByText("₹201", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Annual" }).click();
  await expect(page.getByText("₹7,999", { exact: true })).toBeVisible();
  for (const mode of ["light", "dark"]) {
    if (mode === "dark")
      await page.getByRole("button", { name: "Dark mode" }).click();
    await page.screenshot({
      path: info.outputPath(mode + ".png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
      [],
    );
  }
  await page.getByRole("link", { name: "Start trial", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create your owner account" }),
  ).toBeVisible();
});
test("marketing routes, demo navigation and origin isolation", async ({
  page,
  baseURL,
  request,
}) => {
  const url = new URL("/", baseURL);
  url.hostname = "www.localhost";
  await page.goto(url.href);
  await page.getByRole("link", { name: "Request a demo" }).click();
  await expect(page.getByLabel("Gym name")).toBeVisible();
  for (const path of [
    "tour",
    "roi",
    "templates",
    "pricing",
    "trial",
    "contact",
    "faq",
    "legal/privacy",
    "legal/terms",
    "legal/refunds",
  ]) {
    expect((await request.get(url.origin + "/" + path)).status()).toBe(200);
  }
  expect((await request.get("/pricing")).status()).toBe(404);
  expect(
    (
      await request.post(url.origin + "/api/demos", {
        headers: { Origin: "http://accounts.localhost" },
        data: {},
      })
    ).status(),
  ).toBe(403);
});
