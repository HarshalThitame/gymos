import console from "node:console";
// Invoked by test_auth.py with ephemeral local credentials over stdin only.
import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const [port, host, email, password] = JSON.parse(readFileSync(0, "utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port))
  throw Error("Expected local fixture");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.goto(`http://${host}:${port}/login`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/No active branch/)).toBeVisible({
    timeout: 10000,
  });
  const cookie = (await page.context().cookies()).find(
    (c) => c.name === "gymos",
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Strict");
  await page.reload();
  await expect(page.getByText(/No active branch/)).toBeVisible();
  await page.route("**/api/access", route => route.fulfill({status:503,body:"{}"}), {times:1});
  await page.reload();
  await expect(page.getByText(/Could not check your session/)).toBeVisible();
  await page.getByRole("button", { name: "Resume existing session" }).click();
  await expect(page.getByText(/No active branch/)).toBeVisible();
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Password")).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === "gymos")).toBe(
    false,
  );
  console.log("Mobile login, HttpOnly cookie, resume and logout passed");
} finally {
  await browser.close();
}
