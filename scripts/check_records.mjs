/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, token, fixture, slug, actor] = JSON.parse(readFileSync(0, "utf8"));
if (!Number.isInteger(port) || !token) throw Error("Local session required");
const origin = "http://admin.localhost:" + port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 1440, height: 960 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const calls = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/access") && r.method() === "POST")
      calls.push(r.postDataJSON().command?.op);
  });
  await page.context().addCookies([
    {
      url: origin,
      name: "gymos",
      value: token,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const settle = async () => {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // Allow the 160 ms management theme transition to complete.
    await page.waitForTimeout(250);
  };
  const shot = async (name) => {
    await settle();
    await page.screenshot({
      path: "design/sa9/" + name + ".png",
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBe(0);
    expect(
      await page
        .locator("dialog[open],.sa-history,.mg-panel")
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className),
        ),
    ).toEqual([]);
  };
  const axe = async () => {
    await settle();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => [
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]),
    ).toEqual([]);
  };
  await page.goto(origin + "/admin");
  const matrix = [
    [1440, 960],
    [1280, 800],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 640],
  ];
  async function views(label) {
    for (const [width, height] of matrix) {
      await page.setViewportSize({ width, height });
      for (const theme of ["light", "dark"]) {
        if (
          (await page.locator(".management").getAttribute("data-theme")) !==
          theme
        )
          await button("Dark mode").click();
        await page.evaluate(() => globalThis.scrollTo(0, 0));
        await shot(label + "-" + width + "-" + theme);
        await axe();
        console.log(label, width, theme, "geometry and axe passed");
      }
    }
  }
  const desktop = () => page.setViewportSize({ width: 1440, height: 960 });
  async function history(name, last, label) {
    const trigger = button(name);
    await trigger.press("Enter");
    const region = page.getByRole("region", { name, exact: true });
    await expect(region.locator("blockquote")).toHaveCount(20);
    await region.getByText("Older", { exact: true }).click();
    await expect(region.locator("blockquote")).toHaveCount(16);
    await expect(region.getByText(last, { exact: true })).toBeAttached();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      await button("Hide history").scrollIntoViewIfNeeded();
      await shot(label + "-" + width);
      await axe();
    }
    await region.getByText("Newer", { exact: true }).click();
    await expect(region.locator("blockquote")).toHaveCount(20);
    await button("Hide history").click();
    console.log(name, "older and newer passed");
  }
  await button("Support").click();
  await page.getByLabel("Subject, gym slug or ticket ID").fill(slug);
  await button("Search").click();
  await expect(page.getByText(/1 matched/)).toBeVisible();
  await button("Closed tickets").click();
  await expect(page.getByText(/0 matched/)).toBeVisible();
  await button("Open tickets").click();
  await expect(page.locator("#ticket-" + fixture)).toBeVisible();
  await views("support");
  await desktop();
  await history(
    "Full conversation",
    "Class schedule update 36",
    "conversation",
  );
  await button("Sales").click();
  await page.getByLabel("Source contains").fill(slug);
  await button("Apply filters").click();
  await expect(page.getByText(/1 matched/)).toBeVisible();
  await history("Full activity history", "Session review 36", "lead");
  await button("Gyms").click();
  await page.getByLabel("Search gyms").fill(slug);
  await expect(
    page.getByRole("button", { name: "View details", exact: true }),
  ).toHaveCount(1);
  await button("View details").click();
  await history("Full access history", "Access review 36", "gym");
  await page.keyboard.press("Escape");
  await button("Audit").click();
  await page.getByLabel("From (IST)").fill("2026-12-31");
  await page.getByLabel("To (IST)").fill("2026-01-01");
  await button("Apply filters").click();
  await expect(page.locator(".sa-records").getByRole("alert")).toBeVisible();
  await page.getByLabel("From (IST)").fill("2020-01-01");
  await page.getByLabel("To (IST)").fill("2099-01-01");
  await page.getByLabel("Operator UUID").fill(actor);
  await page.getByLabel("Action contains").fill("TENANTS.");
  await page.getByLabel("Record, event ID or reason").fill(fixture);
  await button("Apply filters").click();
  await expect(page.getByText(/36 matched/)).toBeVisible();
  await button("Next").click();
  await expect(page.locator("article")).toHaveCount(16);
  await page.getByText("Event details").first().click();
  await views("audit");
  await button("Reset").click();
  await expect(page.getByLabel("Operator UUID")).toHaveValue("");
  expect(errors).toEqual([]);
  expect(calls).toEqual(
    expect.arrayContaining(["ticketSearch", "auditSearch", "history"]),
  );
  console.log(
    "Status and search, dates, operator, target, audit page two and reset passed",
  );
} finally {
  await browser.close();
}
