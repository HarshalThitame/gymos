/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, token, capacity] = JSON.parse(readFileSync(0, "utf8"));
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
      path: "design/sa8/" + name + ".png",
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
        .locator("dialog[open],article,.mg-panel")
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
  await button("Email").click();
  await expect(page.getByText("Queue health")).toBeVisible();
  await expect(page.getByText("Reserved attempts")).toBeVisible();
  const labels = {
    paused: "Sending paused",
    ready: "Capacity available",
    low: "At least 80% reserved",
    expired: "Allocation expired",
    exhausted: "Allocation exhausted",
  };
  await expect(
    page.getByText(labels[capacity.status], { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Email" }).getByRole("button"),
  ).toHaveCount(1);
  await button("Refresh email").click();
  await expect(page.getByText("Queue health")).toBeVisible();
  await views("email");
  await page.setViewportSize({ width: 1440, height: 960 });
  await button("Audit").click();
  await expect(page.locator("article").first()).toBeVisible();
  await page.getByText("Event details").first().press("Enter");
  await expect(
    page.getByText("audit.list", { exact: true }).first(),
  ).toBeVisible();
  await views("audit");
  const profile = button("SA Super Admin profile");
  const account = page.getByRole("link", { name: "Account", exact: true });
  const dialog = page.getByRole("dialog", { name: "Account" });
  async function open() {
    await profile.press("Enter");
    await account.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Verified authenticators · 1/)).toBeVisible();
  }
  for (const [width, height] of matrix) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      if (
        (await page.locator(".management").getAttribute("data-theme")) !== theme
      )
        await button("Dark mode").click();
      await open();
      await shot("account-" + width + "-" + theme);
      await axe();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      console.log("account", width, theme, "geometry, keyboard and axe passed");
    }
  }
  await open();
  await button("Sign out").click();
  await button("Cancel").click();
  await button("Sign out").click();
  await shot("sign-out");
  await axe();
  const second = await context.newPage();
  await second.goto(origin + "/admin");
  await expect(second.locator(".management aside")).toBeVisible();
  await button("Confirm sign out").click();
  await page.waitForURL(origin + "/login");
  await expect(second.locator(".management aside")).toHaveCount(0);
  await expect(second.getByText(/Access unavailable/)).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "gymos")).toBe(false);
  expect(errors).toEqual([]);
  console.log(
    "Read-only email, audit detail, logout cancellation, cookie clearing and second tab denial passed",
  );
} finally {
  await browser.close();
}
