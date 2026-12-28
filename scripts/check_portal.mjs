import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import qr from "qrcode-generator";
import console from "node:console";
import process from "node:process";
const [port, host, one, two, token] = JSON.parse(readFileSync(0, "utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port))
  throw Error("Local only");
const url = "http://" + host + ":" + port;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 800 },
    permissions: [],
  });
  const cookie = (value) =>
    ctx.addCookies([
      { name: "gymos", value, url, httpOnly: true, sameSite: "Strict" },
    ]);
  await cookie(one);
  const page = await ctx.newPage();
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(url + "/me/pass");
  await expect(page.getByText("Member M-001")).toBeVisible();
  await page.goto(url + "/me/scan");
  await button("Start camera").click();
  await expect(page.getByText(/Camera unavailable/)).toBeVisible();
  await cookie(two);
  await page.goto(url + "/me/scan");
  await expect(page.getByText(/M-002/)).toBeVisible();
  const code = qr(0, "M");
  code.addData(token);
  code.make();
  await page.evaluate(
    (src) => {
      globalThis.navigator.mediaDevices.getUserMedia = async () => {
        const image = new globalThis.Image();
        image.src = src;
        await image.decode();
        const canvas = globalThis.document.createElement("canvas");
        canvas.width = canvas.height = 480;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, 0, 0, 480, 480);
        const stream = canvas.captureStream(10);
        globalThis.track = stream.getVideoTracks()[0];
        return stream;
      };
    },
    code.createDataURL(6, 24),
  );
  await button("Start camera").click();
  await expect(page.getByText("Checked in successfully.")).toBeVisible();
  expect(await page.evaluate(() => globalThis.track.readyState)).toBe("ended");
  await page.goto(url + "/me/attendance");
  await expect(page.getByText("Checked in", { exact: true })).toBeVisible();
  await page.goto(url + "/me/receipts");
  await expect(page.getByText(/No receipts yet/)).toBeVisible();
  await cookie(one);
  await page.evaluate(() =>
    new globalThis.BroadcastChannel("gymos-session").postMessage("changed"),
  );
  await expect(page.getByText(/Refunded/)).toBeVisible();
  const manifest = await (
    await ctx.request.get(url + "/me/manifest.webmanifest")
  ).json();
  expect(manifest.scope).toBe("/me/");
  expect(manifest.start_url).toBe("/me/home");
  for (const icon of manifest.icons)
    expect((await ctx.request.get(url + icon.src)).status()).toBe(200);
  expect(
    await page.evaluate(
      async () => (await globalThis.navigator.serviceWorker.ready).scope,
    ),
  ).toBe(url + "/me/");
  for (const path of [
    "pass",
    "receipts",
    "attendance",
    "preferences",
    "scan",
  ]) {
    await page.goto(url + "/me/" + path);
    await expect(button("Refresh")).toBeVisible();
    if (path === "preferences") {
      await button("Allow renewal emails").click();
      await expect(page.getByText("Saved. Reminders are on.")).toBeVisible();
      await button("Turn off reminders").click();
      await expect(page.getByText("Saved. Reminders are off.")).toBeVisible();
    }
    for (const width of [320, 420]) {
      await page.setViewportSize({ width, height: 820 });
      if (width === 420) await button("Dark").click();
      expect(
        await page.evaluate(
          () => globalThis.document.documentElement.scrollWidth,
        ),
      ).toBe(width);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ).toEqual([]);
    }
    if (process.env.GYMOS_FIXTURE_SHOTS)
      await page.screenshot({
        path: process.env.GYMOS_FIXTURE_SHOTS + "/portal-" + path + ".png",
      });
  }
  expect(await page.evaluate(async () => globalThis.caches.keys())).toEqual([]);
  await ctx.setOffline(true);
  await expect(page.getByText(/Nothing is queued/)).toBeVisible();
  await expect(button("Start camera")).toHaveCount(0);
  await expect(page.getByText(/M-001/)).toHaveCount(0);
  await ctx.setOffline(false);
  await expect(button("Refresh")).toBeVisible();
  console.log(
    "Member pass, scoped worker, denied camera, camera QR, switch, offline and axe passed",
  );
} finally {
  await browser.close();
}
