import { chromium, expect } from "@playwright/test";
import { createInterface } from "node:readline";
import process from "node:process";
import console from "node:console";
const commands = createInterface({ input: process.stdin })[
  Symbol.asyncIterator
]();
const [port, token] = JSON.parse((await commands.next()).value);
if (!Number.isInteger(port) || !token) throw Error("Local session required");
const browser = await chromium.launch();
try {
  const url = "http://admin.localhost:" + port;
  const page = await browser.newPage();
  await page
    .context()
    .addCookies([
      { url, name: "gymos", value: token, httpOnly: true, sameSite: "Strict" },
    ]);
  await page.goto(url + "/admin");
  const refresh = page.getByRole("button", { name: "Refresh overview" });
  await expect(refresh).toBeEnabled();
  await expect(page.locator(".mg-card")).toHaveCount(4);
  console.log("ready");
  if ((await commands.next()).value !== "revoked")
    throw Error("Missing revocation");
  await refresh.click();
  await expect(
    page.getByRole("status").filter({ hasText: "Access unavailable" }),
  ).toContainText("Access unavailable");
  await expect(page.locator("nav,aside,table,.mg-card,.sa-home")).toHaveCount(
    0,
  );
} finally {
  process.stdin.destroy();
  await browser.close();
}
