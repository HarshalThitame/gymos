/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createInterface } from "node:readline";
import process from "node:process";
import console from "node:console";
const input = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const [port, token, prefix, id] = JSON.parse((await input.next()).value);
if (!Number.isInteger(port) || !token || !/^sa4-[a-f0-9]{8}-$/.test(prefix))
  throw Error("Local fixtures only");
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
  const rows = page.locator(".gd-list tbody tr");
  const search = page.getByLabel("Search gyms");
  const access = page.getByRole("combobox", { name: "Access", exact: true });
  const trials = page.getByRole("combobox", {
    name: "Subscription",
    exact: true,
  });
  const dialog = page.getByRole("dialog");
  const first = rows.filter({ hasText: prefix + "01" });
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
      path: "docs/evidence/sa4/" + name + ".png",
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
        .locator("dialog[open],.gd-list,.gd .mg-cards,.gd .mg-filters")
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
  await button("Total gyms").click();
  await expect(rows).toHaveCount(20);
  await expect(first).toHaveCount(1);
  const counts = await page.locator(".mg-card strong").allTextContents();
  if (!process.env.GYMOS_ACTIONS_ONLY)
    for (const [width, height] of [
      [1440, 960],
      [1280, 800],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [320, 640],
    ]) {
      await page.setViewportSize({ width, height });
      for (const theme of ["light", "dark"]) {
        if (
          (await page.locator(".management").getAttribute("data-theme")) !==
          theme
        )
          await button("Dark mode").click();
        await page.evaluate(() => globalThis.scrollTo(0, 0));
        await shot(width + "-" + theme);
        await axe();
        const view = first.getByRole("button", { name: "View details" });
        if (width <= 768) {
          await first.evaluate((el) => el.scrollIntoView({ block: "center" }));
          await shot("cards-" + width + "-" + theme);
        }
        await view.press("Enter");
        await expect(dialog.getByText("Owner contact")).toBeVisible();
        await expect(dialog).toContainText("owner-");
        await expect(dialog).toContainText("Monthly");
        await shot("detail-" + width + "-" + theme);
        await axe();
        if (width === 1440) {
          await button("Full details").click();
          await shot("full-" + theme);
        }
        await page.keyboard.press("Escape");
        await expect(view).toBeFocused();
        console.log(
          width,
          theme,
          "directory, drawer, geometry, keyboard, axe passed",
        );
      }
    }
  await page.setViewportSize({ width: 1440, height: 960 });
  await button("Next").click();
  await expect(rows.filter({ hasText: prefix + "23" })).toHaveCount(1);
  const start = calls.length;
  await search.pressSequentially(prefix + "01", { delay: 15 });
  await expect(rows).toHaveCount(1);
  expect(calls.slice(start)).toEqual(["gymDirectory"]);
  await search.fill("Horizon Strength");
  await expect(rows).toContainText(["Horizon Strength"]);
  await search.fill("sa4-no-results-" + prefix);
  await expect(page.getByText("No gyms match these filters.")).toBeVisible();
  await shot("no-results");
  await search.fill(prefix);
  await access.selectOption("suspended");
  await trials.selectOption("true");
  await expect(rows).toHaveCount(2);
  expect(await page.locator(".mg-card strong").allTextContents()).toEqual(
    counts,
  );
  for (const [w, h] of [
    [1440, 960],
    [390, 844],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    for (const theme of ["dark", "light"]) {
      if (
        (await page.locator(".management").getAttribute("data-theme")) !== theme
      )
        await button("Dark mode").click();
      await page.evaluate(() => globalThis.scrollTo(0, 0));
      await shot("filter-" + w + "-" + theme);
    }
  }
  console.log(
    "Pagination, debounced global slug and name search, no matches and combined filters passed",
  );
  await button("Reset").click();
  await expect(rows).toHaveCount(20);
  await page.getByRole("combobox", { name: "Sort by" }).selectOption("oldest");
  await expect(page.locator(".gd-meta")).toBeVisible();
  await search.fill(prefix + "03");
  await expect(rows).toHaveCount(1);
  await button("View details").click();
  await expect(dialog.getByText("Unavailable").first()).toBeVisible();
  await shot("missing");
  await page.keyboard.press("Escape");
  await search.fill(prefix + "01");
  await expect(first).toBeVisible();
  await first.getByRole("button", { name: "View details" }).click();
  await dialog.getByRole("button", { name: "Suspend access" }).click();
  await expect(
    page.getByRole("dialog", { name: "Suspend access" }),
  ).toBeVisible();
  await button("Cancel").click();
  await expect(page.getByRole("dialog", { name: "Gym details" })).toBeVisible();
  await page.keyboard.press("Escape");
  const menu = button("More actions for " + prefix + "01");
  async function preview(restore) {
    await menu.press("Enter");
    const action = button(restore ? "Restore access" : "Suspend access");
    await action.click();
    await expect(dialog).toContainText(prefix + "01");
    const submit = button(
      restore ? "Confirm restoration" : "Confirm suspension",
    );
    await expect(submit).toBeDisabled();
    await page.getByLabel("Audit reason").fill("     ");
    await expect(submit).toBeDisabled();
    await page
      .getByLabel("Audit reason")
      .fill(restore ? "Access review complete" : "Pending account review");
    for (const [w, h] of [
      [390, 844],
      [1440, 960],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await shot(
        (restore ? "restore" : "suspend") +
          "-" +
          w +
          "-" +
          (await page.locator(".management").getAttribute("data-theme")),
      );
      await axe();
    }
    return submit;
  }
  await preview(false);
  await button("Cancel").click();
  expect(calls.filter((x) => x === "status")).toHaveLength(0);
  await button("Dark mode").click();
  const submit = await preview(false);
  await submit.evaluate((el) => {
    el.click();
    el.click();
  });
  await expect(first).toContainText("Suspended");
  expect(calls.filter((x) => x === "status")).toHaveLength(1);
  console.log("suspended");
  expect((await input.next()).value).toBe("ok");
  await button("Overview").click();
  await expect(page.locator(".mg-attention b").nth(1)).toHaveText(
    String(Number(counts[3]) + 1),
  );
  await button("Suspended").click();
  await expect(access).toHaveValue("suspended");
  await expect(first).toBeVisible();
  await preview(true);
  await button("Cancel").click();
  await button("Dark mode").click();
  await (await preview(true)).click();
  await expect(
    page.getByText(/access restored\. Billing unchanged/),
  ).toBeVisible();
  await expect(page.locator(".gd-meta")).toBeVisible();
  await expect(first).toHaveCount(0);
  await button("Overview").click();
  await expect(page.locator(".mg-attention b").nth(1)).toHaveText(counts[3]);
  await button("Active trials").click();
  await expect(trials).toHaveValue("true");
  await expect(page.locator(".gd-meta p")).toContainText(counts[2] + " gyms");
  await button("Reset").click();
  await expect(first).toBeVisible();
  await first.getByRole("button", { name: "View details" }).click();
  await expect(dialog).toContainText("Access review complete");
  await expect(dialog).toContainText("Pending account review");
  await button("Full details").click();
  await shot("audit");
  await page.keyboard.press("Escape");
  console.log(
    "Cancel, required reason, double submit, dashboard refresh, all drill-downs and access history passed",
  );
  await page.route(
    "**/api/access",
    (route) => route.fulfill({ status: 503, body: "{}" }),
    { times: 1 },
  );
  await button("Refresh").click();
  await expect(button("Retry")).toBeVisible();
  await shot("error");
  await button("Retry").click();
  await expect(first).toBeVisible();
  expect(errors).toEqual([]);
  console.log("Retry passed");
  await search.fill(prefix + "01");
  await expect(rows).toHaveCount(1);
  await first.getByRole("button", { name: "View details" }).click();
  await expect(dialog).toContainText(id);
  await page.keyboard.press("Escape");
  await page.route(
    "**/api/access",
    (route) => route.fulfill({ status: 409, body: "{}" }),
    { times: 1 },
  );
  await menu.click();
  await button("Suspend access").click();
  await page.getByLabel("Audit reason").fill("Check conflict handling");
  await button("Confirm suspension").click();
  await expect(dialog).toContainText("Record changed");
  await button("Refresh directory").click();
  await expect(first).toContainText("Enabled");
  console.log(
    "Drawer cancellation and simulated revision conflict recovery passed",
  );
  console.log("revoke");
  expect((await input.next()).value).toBe("revoked");
  await button("Refresh").click();
  await expect(page.getByText(/Access unavailable/)).toBeVisible();
  await expect(page.locator(".gd,nav,table,aside")).toHaveCount(0);
  console.log("Revoked grant removed all directory data");
} finally {
  process.stdin.destroy();
  await browser.close();
}
