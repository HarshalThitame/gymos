import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { Buffer } from "node:buffer";
import console from "node:console";
import AxeBuilder from "@axe-core/playwright";

const [port, email, password] = JSON.parse(readFileSync(0, "utf8"));
if (!Number.isInteger(port) || !/^admin-[a-f0-9]{8}@example\.invalid$/.test(email))
  throw Error("Local fixture required");
const url = "http://admin.localhost:" + port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const scan = async (step) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    console.log(step, "axe", violations.map(v => [v.id, v.nodes.length]));
    expect(violations.map(v => v.id)).toEqual([]);
  };
  const response = await page.goto(url + "/admin");
  const headers = response.headers();
  expect(headers["cache-control"]).toContain("no-store");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  await expect(page.getByRole("status")).toContainText("Access unavailable");
  await scan("Anonymous denial");
  await page.goto(url + "/login");
  await scan("Sign in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await button("Sign in").press("Enter");
  await button("Set up authenticator").press("Enter");
  const field = page.getByLabel("6-digit code");
  await expect(field).toBeVisible();
  await scan("TOTP enrollment");
  // Never record the setup key, OTP or credentials in evidence.
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...(await page.locator("code").innerText()).replace(/=+$/, "")]
    .map(c => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const otp = (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000;
  await field.fill(String(otp).padStart(6, "0"));
  await button("Verify").press("Enter");
  await expect(page.getByRole("link", { name: "Open Super Admin" })).toHaveAttribute("href", "/admin");
  await expect(page.locator("code")).toHaveCount(0);
  await scan("Verified platform session");
  await button("Sign out").press("Enter");
  await expect(button("Sign in")).toBeVisible();
  expect((await page.context().cookies()).some(c => c.name === "gymos")).toBe(false);
  console.log("Security headers, password login, TOTP setup and verification, admin link and logout passed");
} finally {
  await browser.close();
}
