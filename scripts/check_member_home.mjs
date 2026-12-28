import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import console from "node:console";
import process from "node:process";
const [port, host, one, two, visitState = "Checked in"] = JSON.parse(
  readFileSync(0, "utf8"),
);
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
  for (const path of ["home", "fitness"]) {
    await page.goto(url + "/me/" + path);
    if (path === "home") {
      await expect(page.getByText("Member M-001")).toBeVisible();
      await expect(page.getByText(/Refunded/)).toBeVisible();
    } else {
      for (const text of [
        "Lunch",
        "2 sets × 10 reps",
        "72 kg",
        "10 / 9 reps",
        "Use a bench",
      ])
        await expect(page.getByText(text)).toBeVisible();
      await expect(page.getByText(/PRIVATE|DRAFT/)).toHaveCount(0);
    }
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const theme of ["light", "dark"]) {
        if (theme === "dark") await button("Dark").click();
        await page.evaluate(() =>
          Promise.allSettled(
            globalThis.document
              .getAnimations()
              .filter((a) => a instanceof globalThis.CSSTransition)
              .map((a) => a.finished),
          ),
        );
        expect(
          await page.evaluate(
            () => globalThis.document.documentElement.scrollWidth,
          ),
        ).toBe(width);
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(
          result.violations.map((v) => [
            path,
            width,
            theme,
            v.id,
            v.nodes.map((n) => n.failureSummary),
          ]),
        ).toEqual([]);
        await button("Refresh").scrollIntoViewIfNeeded();
        const detail = page.getByText(path === "home" ? /Refunded/ : "Lunch");
        await detail.scrollIntoViewIfNeeded();
        await expect(detail).toBeInViewport({ ratio: 1 });
        await detail.click({ trial: true });
        await page.evaluate(() =>
          globalThis.scrollTo(
            0,
            globalThis.document.documentElement.scrollHeight,
          ),
        );
        if (process.env.GYMOS_MEMBER_SHOTS)
          await page.screenshot({
            fullPage: true,
            path:
              process.env.GYMOS_MEMBER_SHOTS +
              "/" +
              path +
              "-" +
              width +
              "-" +
              theme +
              ".png",
          });
      }
      await button("Light").click();
    }
  }
  await cookie(two);
  await page.evaluate(() =>
    new globalThis.BroadcastChannel("gymos-session").postMessage("changed"),
  );
  await expect(page.getByText("No published workout plan yet.")).toBeVisible();
  await expect(page.getByText(/Lunch|72 kg|Box squat/)).toHaveCount(0);
  await page.goto(url + "/me/home");
  await expect(page.getByText("Member M-002")).toBeVisible();
  await expect(page.getByText(/days? left/)).toBeVisible();
  await expect(page.getByText("No receipts yet.")).toBeVisible();
  const visits = page.getByText(visitState, { exact: true });
  await expect(visits).toHaveCount(visitState === "Completed" ? 2 : 1);
  await expect(visits.first()).toBeVisible();
  await button("Sign out").click();
  await page.waitForURL("**/login");
  await page.goto(url + "/me/home");
  await expect(
    page.getByText(/Sign in with a linked membership/),
  ).toBeVisible();
  await expect(page.getByText(/M-00/)).toHaveCount(0);
  expect(await page.evaluate(() => globalThis.caches.keys())).toEqual([]);
  console.log(
    "Two member homes, fitness isolation, progress, themes, axe and logout passed",
  );
} finally {
  await browser.close();
}
