/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
import process from "node:process";

const [port, token, authorized] = JSON.parse(readFileSync(0, "utf8"));
if (!Number.isInteger(port) || !token) throw Error("Local fixtures only");
const url = "http://admin.localhost:" + port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ hasTouch: true });
  await context.addCookies([
    { url, name: "gymos", value: token, httpOnly: true, sameSite: "Strict" },
  ]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydration|react error/i.test(message.text())
    )
      errors.push(message.text());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const shell = page.locator(".management");
  const capture = async (name) => {
    if (process.env.GYMOS_SHELL_SHOTS)
      await page.screenshot({
        path: process.env.GYMOS_SHELL_SHOTS + "/" + name + ".png",
        animations: "disabled",
        fullPage: /^\d/.test(name),
      });
  };
  await page.goto(url + "/admin");
  if (!authorized) {
    await expect(page.getByRole("status")).toContainText("Access unavailable");
    await expect(page.locator("nav,aside,table")).toHaveCount(0);
    console.log(
      "No platform navigation or records before MFA or after revocation",
    );
  } else {
    const subscriptions = () =>
      expect(
        page.getByRole("table", { name: "Gym subscriptions" }),
      ).toBeVisible();
    async function ready() {
      await expect(button("Refresh overview")).toBeEnabled();
      await expect(page.locator(".mg-card")).toHaveCount(4);
      await expect(page.locator(".sa-panels section")).toHaveCount(4);
    }
    await ready();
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
        if ((await shell.getAttribute("data-theme")) !== theme)
          await button("Dark mode").click();
        const response = await page.reload();
        expect(await response.text()).toContain('data-theme="' + theme + '"');
        await ready();
        await expect(shell).toHaveAttribute("data-theme", theme);
        await page.evaluate(() => document.fonts.ready);
        await capture("viewport-" + width + "-" + theme);
        const contentHeight = await page.evaluate(
          () => document.documentElement.scrollHeight,
        );
        await page.setViewportSize({ width, height: contentHeight });
        await capture(width + "-" + theme);
        await page.setViewportSize({ width, height });
        const issues = await page.evaluate(() => {
          const findings = [];
          if (
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth
          )
            findings.push("page");
          for (const container of document.querySelectorAll(
            ".mg-header,.mg-dock,.mg-cards,.mg-attention,.mg-card,.mg-panel,table,.mg-title",
          )) {
            if (container.scrollWidth > container.clientWidth + 1)
              findings.push(container.className);
            const boxes = Array.from(container.children).map((c) =>
              c.getBoundingClientRect(),
            );
            for (const [i, r] of boxes.entries())
              for (const s of boxes.slice(i + 1)) {
                if (
                  Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 &&
                  Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1
                )
                  findings.push("overlap " + container.className);
              }
          }
          return findings;
        });
        expect(issues).toEqual([]);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => [
            v.id,
            v.nodes[0].target,
            v.nodes[0].failureSummary,
          ]),
        ).toEqual([]);
        const slider = page.getByRole("slider");
        await slider.press("Home");
        await slider.press("ArrowRight");
        await expect(slider).toHaveValue("1");
        await slider.hover();
        await expect(page.locator(".sa-plot output")).toBeVisible();
        await slider.tap();
        await expect(page.locator(".sa-plot output")).toBeVisible();
        await button("How MRR is calculated").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        if (width === 390) await capture("mrr-" + theme);
        await page.keyboard.press("Escape");
        await button("Open registration table").click();
        await expect(page.getByRole("dialog").locator("tbody tr")).toHaveCount(
          30,
        );
        if (width === 1440) await capture("daily-" + theme);
        await page.keyboard.press("Escape");
        await button("Quick actions").click();
        await expect(button("Open sales")).toBeVisible();
        if (width === 390) await capture("actions-" + theme);
        await page.keyboard.press("Escape");
        const profile = button("SA Super Admin profile");
        await profile.press("Enter");
        if (width === 1440) await capture("profile-" + theme);
        await page.keyboard.press("Tab");
        await expect(page.getByRole("link", { name: "Account" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(profile).toBeFocused();
        if (width > 1000) {
          const toggle = button("Toggle sidebar");
          await toggle.press("Space");
          await expect(toggle).toHaveAttribute("aria-expanded", "false");
          await expect(button("Overview")).toHaveAttribute(
            "aria-current",
            "page",
          );
          if (width === 1440) await capture("compact-" + theme);
          await toggle.press("Space");
        } else {
          const open = button("Open navigation");
          await open.press("Enter");
          await expect(page.getByRole("dialog")).toBeVisible();
          if (width === 390) await capture("drawer-" + theme);
          await page.keyboard.press("Escape");
          await expect(open).toBeFocused();
          if (width <= 700) {
            await button("More").click();
            await page
              .getByRole("dialog")
              .getByRole("button", { name: "Sales" })
              .click();
            await expect(
              page.getByRole("heading", { name: "Sales", exact: true }),
            ).toBeVisible();
            await expect(page.locator("main")).toBeFocused();
            await button("Overview").click();
            await ready();
          }
        }
        console.log(
          width,
          theme,
          "geometry, axe, persistence, keyboard and navigation passed",
        );
      }
    }
    const snapshot = await page.locator(".mg-card strong").allTextContents();
    const reads = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/access") && r.method() === "POST")
        reads.push(r.postDataJSON().action);
    });
    const range = page.getByLabel("Analytics period");
    const actual = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/access") &&
        r.request().postDataJSON()?.action === "dashboard",
    );
    await range.selectOption("7");
    const payload = await (await actual).json();
    await ready();
    const m = payload.metrics;
    expect(snapshot).toEqual([
      String(m.gyms),
      new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(m.mrr / 100),
      String(m.trials),
      String(m.recurring),
    ]);
    expect(await page.locator(".mg-attention b").allTextContents()).toEqual(
      [m.pastDue, m.suspended, m.openTickets].map(String),
    );
    if (m.observedFailedInvoices === null)
      await expect(
        page.getByText("Observed failed invoices", { exact: false }),
      ).toContainText("Unavailable");
    console.log(
      "Rendered KPI and attention values match API",
      JSON.stringify(m),
    );
    expect(reads).toEqual(["dashboard"]);
    expect(await page.locator(".mg-card strong").allTextContents()).toEqual(
      snapshot,
    );
    await expect(page.locator(".sa-counts strong").first()).toHaveText(
      String(payload.metrics.registrations),
    );
    await expect(page.locator(".sa-counts strong").last()).toHaveText(
      String(payload.metrics.conversions),
    );
    await button("View Daily registration summary").click();
    expect(
      await page
        .getByRole("dialog")
        .locator("tbody td:last-child")
        .allTextContents(),
    ).toEqual(payload.days.map((d) => String(d.registrations)).reverse());
    await page.keyboard.press("Escape");
    await page
      .locator(".sa-plot")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await capture("seven-days");
    if (await page.locator(".sa-ticket").count()) {
      await page.locator(".sa-ticket").first().click();
      await expect(page.locator("article:focus")).toBeVisible();
      await button("Overview").click();
      await ready();
      console.log("Recent support ticket opened and focused");
    }
    let fail = true;
    await page.route("**/api/access", (route) => {
      if (fail && route.request().postDataJSON().command?.tab === "sales") {
        fail = false;
        return route.fulfill({ status: 503, body: "{}" });
      }
      return route.continue();
    });
    await button("Refresh overview").click();
    await expect(button("Retry sales")).toBeVisible();
    await expect(page.locator(".mg-card")).toHaveCount(4);
    await button("Retry sales").click();
    await expect(button("Retry sales")).toHaveCount(0);
    await ready();
    await expect(
      page.locator(".sa-bars").or(page.getByText("No sales leads yet.")),
    ).toBeVisible();
    await page.unroute("**/api/access");
    const stamp = await page.locator(".mg-title p").innerText();
    await page.route(
      "**/api/access",
      (route) => route.fulfill({ status: 429, body: "{}" }),
      { times: 1 },
    );
    await range.selectOption("7");
    await expect(button("Retry dashboard")).toBeVisible();
    await expect(page.locator(".mg-title p")).toHaveText(stamp);
    await button("Retry dashboard").click();
    await ready();
    await expect(page.getByRole("slider")).toHaveAttribute("max", "6");
    console.log(
      "Dashboard 429 keeps last successful timestamp and retries on request",
    );

    console.log(
      "Range-only read, unchanged snapshot, API totals, daily rows and isolated retry passed",
    );
    await button("Open navigation").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Email" })
      .click();
    await expect(button("Refresh email")).toBeVisible();
    await expect(page.getByText("Queue health")).toBeVisible();
    await expect(page.getByText("Reply-To", { exact: true })).toHaveCount(0);
    await button("Subscriptions").click();
    await subscriptions();
    const change = page
      .getByRole("button", { name: /^(Suspend|Restore) access$/ })
      .first();
    await change.click();
    await expect(page.getByLabel("Audit reason")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(change).toBeFocused();
    expect(errors).toEqual([]);
    console.log(
      "Email monitoring, confirmation cancellation and hydration passed",
    );
  }
} finally {
  await browser.close();
}
