/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, host, owner, admin] = JSON.parse(readFileSync(0, "utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port))
  throw Error("Local fixtures only");
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  async function visit(domain, token, path) {
    const url = "http://" + domain + ":" + port;
    await context.addCookies([
      { url, name: "gymos", value: token, httpOnly: true, sameSite: "Strict" },
    ]);
    await page.goto(url + path);
    if (path === "/admin") await button("Subscriptions").click();
    await expect(page.getByText("All times in IST")).toBeVisible();
  }
  async function check(ownerDesk = false) {
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      // Sample the selected theme after the shared button colour transition.
      await page.evaluate(async () => {
        await new Promise((resolve) =>
          globalThis.requestAnimationFrame(resolve),
        );
        await Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished),
        );
      });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ).toEqual([]);
      await button(ownerDesk ? (width === 320 ? "Light" : "Dark") : "Dark mode").click();
    }
  }
  await visit(host, owner, "/desk/support");
  await check(true);
  await page
    .getByText("Data export or account closure", { exact: true })
    .click();
  await page
    .getByLabel("Request type")
    .selectOption({ label: "Gym data export" });
  await page
    .getByLabel("Scope without personal details")
    .fill("Synthetic export review");
  await button("Submit privacy request").click();
  await expect(page.getByText("Synthetic export review")).toBeVisible();
  await page.getByLabel("Subject").fill("Fixture help");
  await page.getByLabel("Issue", { exact: true }).fill("Question for support");
  await button("Open ticket").click();
  await expect(page.getByText("Question for support")).toBeVisible();
  await visit("admin.localhost", admin, "/admin");
  await check();
  for (const tab of ["Sales", "Audit", "Support"]) {
    await button(tab).click();
    await expect(page.getByText("All times in IST")).toBeVisible();
    if (tab === "Sales") await page.getByText("Add qualified gym").click();
    await check();
  }
  const ticket = page.locator("article").filter({ hasText: "Fixture help" });
  await ticket.getByLabel("Reply").fill("Support response");
  await ticket.getByText("Send reply").click();
  await expect(ticket.getByText("Support response")).toBeVisible();
  await visit(host, owner, "/desk/support");
  await expect(page.getByText("Support response")).toBeVisible();
  console.log("Operations MFA, support round trip, widths and axe passed");
} finally {
  await browser.close();
}
