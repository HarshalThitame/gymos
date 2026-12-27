/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, token, plans] = JSON.parse(readFileSync(0, "utf8"));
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
  const dialog = page.getByRole("dialog");
  const settle = async () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((r) => globalThis.requestAnimationFrame(r));
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      );
    });
  const shot = async (name) => {
    await settle();
    await page.screenshot({
      path: "docs/evidence/sa5/" + name + ".png",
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
        .locator("dialog[open],.pc-grid,.mg-panel")
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className),
        ),
    ).toEqual([]);
  };
  const axe = async () => {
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
  await button("Subscriptions").click();
  await expect(
    page.getByRole("table", { name: "Gym subscriptions" }),
  ).toBeVisible();
  await views("subscriptions");
  const metrics = await page.locator(".mg-card strong").allTextContents();
  const status = page.getByRole("combobox", { name: "Subscription status" });
  const cycle = page.getByRole("combobox", { name: "Billing cycle" });
  await status.selectOption("past_due");
  await expect(page.getByText(/gyms? matched/)).toBeVisible();
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/access") &&
      r.request().postDataJSON().command?.cycle === "monthly",
  );
  await cycle.selectOption("monthly");
  const filtered = await (await response).json();
  expect(
    filtered.rows.every(
      (row) => row.status === "past_due" && row.cycle === "monthly",
    ),
  ).toBeTruthy();
  await expect(page.getByText(/gyms? matched/)).toContainText(
    String(filtered.matched),
  );
  expect(await page.locator(".mg-card strong").allTextContents()).toEqual(
    metrics,
  );
  for (const [width, height, theme] of [
    [390, 844, "dark"],
    [1440, 960, "light"],
  ]) {
    await page.setViewportSize({ width, height });
    if (
      (await page.locator(".management").getAttribute("data-theme")) !== theme
    )
      await button("Dark mode").click();
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    await shot("filtered-" + theme);
    await axe();
  }
  await status.selectOption("none");
  await expect(page.getByText("0 gyms matched")).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Gym subscriptions" }),
  ).toHaveCount(0);
  await button("Reset").click();
  await expect(
    page.getByRole("table", { name: "Gym subscriptions" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await button("Dark mode").click();
  console.log(
    "Server status and cycle combination, unchanged snapshot, zero matches and reset passed",
  );
  await page.locator(".pc-link").first().press("Enter");
  await expect(dialog).toContainText("Paid until");
  await shot("details-320");
  await page.keyboard.press("Escape");
  await button("Manage pricing").click();
  const cards = page.locator(".pc-grid section");
  await expect(cards).toHaveCount(plans.filter((p) => p.available).length);
  const amount = (v) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(v / 100);
  for (const plan of plans.filter((p) => p.available)) {
    const card = cards.filter({ hasText: new RegExp(plan.code, "i") });
    for (const value of [
      amount(plan.monthly),
      amount(plan.annual),
      "v" + plan.revision,
    ])
      await expect(card).toContainText(value);
  }
  await views("plans");
  const plan = plans.find((p) => p.available && p.code === "growth");
  for (const [width, height, theme] of [
    [390, 844, "dark"],
    [1440, 960, "light"],
  ]) {
    await page.setViewportSize({ width, height });
    if (
      (await page.locator(".management").getAttribute("data-theme")) !== theme
    )
      await button("Dark mode").click();
    await button("Revise plan for Growth").click();
    await expect(button("Review changes")).toBeDisabled();
    await page.getByLabel("Audit reason").fill("Local version review");
    await expect(button("Review changes")).toBeDisabled();
    await page.getByLabel(/Monthly price/).fill("1.234");
    await expect(button("Review changes")).toBeDisabled();
    await page
      .getByLabel(/Monthly price/)
      .fill(((plan.monthly + 1) / 100).toFixed(2));
    await shot("edit-" + theme);
    await axe();
    await button("Review changes").click();
    await expect(dialog).toContainText(amount(plan.monthly + 1));
    await shot("confirm-" + theme);
    await axe();
    if (theme === "dark") {
      await button("Back").click();
      await button("Cancel").click();
    } else {
      let posts = 0;
      await page.route("**/api/access", (route) => {
        if (route.request().postDataJSON().command?.op !== "revisePlan")
          return route.continue();
        posts++;
        return route.fulfill({ status: 409, body: "{}" });
      });
      await button("Publish version").evaluate((el) => {
        el.click();
        el.click();
      });
      await expect(dialog).toContainText("Record changed");
      expect(posts).toBe(1);
      await button("Reload plans").click();
      await expect(button("Revise plan for Growth")).toBeVisible();
    }
  }
  expect(errors).toEqual([]);
  console.log(
    "Current prices, version, validation, paise review, cancellation, intercepted conflict, duplicate protection and reload passed",
  );
} finally {
  await browser.close();
}
