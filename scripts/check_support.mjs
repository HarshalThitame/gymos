/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, token, fixture] = JSON.parse(readFileSync(0, "utf8"));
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
      path: "design/sa7/" + name + ".png",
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
        .locator("dialog[open],.support-thread,.mg-panel")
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
  await button("Support").click();
  const thread = page.locator("#ticket-" + fixture);
  await expect(thread).toBeVisible();
  await views("inbox");
  await page.setViewportSize({ width: 1440, height: 960 });
  await button("Open tickets").focus();
  await page.keyboard.press("Enter");
  await expect(button("Open tickets")).toHaveAttribute("aria-pressed", "true");
  await expect(thread).toBeVisible();
  await thread
    .getByLabel("Reply")
    .fill("We updated your timetable. Please check the morning class.");
  await thread.getByText("Send reply").click();
  await expect(thread.getByText(/We updated/)).toBeVisible();
  await expect(button("Open tickets")).toHaveAttribute("aria-pressed", "true");
  await thread.getByText("Close ticket", { exact: true }).click();
  await thread.getByText("Confirm closure").scrollIntoViewIfNeeded();
  await shot("confirm");
  await axe();
  await thread.getByText("Confirm closure").click();
  await expect(thread).toHaveCount(0);
  await button("Closed tickets").click();
  await expect(thread).toBeVisible();
  await expect(thread.getByRole("textbox")).toHaveCount(0);
  await expect(thread.getByText(/Replies are disabled/)).toBeVisible();
  await views("closed");
  await button("All tickets").click();
  await expect(thread).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "Keyboard filters, reply, closure, read-only history and reset passed",
  );
} finally {
  await browser.close();
}
