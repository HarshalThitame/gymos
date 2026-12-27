import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import console from "node:console";

const [port, token] = JSON.parse(readFileSync(0, "utf8"));
if (!Number.isInteger(port) || !token) throw Error("Local session required");
const url = "http://admin.localhost:" + port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await context.addCookies([{ url, name: "gymos", value: token, httpOnly: true }]);
  const page = await context.newPage();
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(url + "/admin");
  await expect(button("Refresh overview")).toBeEnabled();
  let release;
  const pause = new Promise((resolve) => { release = resolve; });
  let requests = 0;
  await page.route("**/api/access", async (route) => {
    if (route.request().postDataJSON()?.command?.op !== "ticketSearch")
      return route.continue();
    if (++requests > 1) return route.continue();
    await pause;
    await route.fulfill({ status: 503, json: {} });
  });
  await button("Support").press("Enter");
  await expect(page.locator(".feedback .skeleton")).toBeVisible();
  await expect(button("Refresh")).toBeDisabled();
  release();
  await expect(page.locator(".feedback")).toContainText("Request failed");
  await button("Refresh").press("Enter");
  await expect(page.getByText("All times in IST")).toBeVisible();
  expect(requests).toBe(2);
  console.log("390px reduced motion, keyboard, delayed loading, disabled refresh, injected 503 and real recovery passed");
} finally {
  await browser.close();
}
