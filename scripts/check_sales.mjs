/* global document */
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
const [port, token, slug] = JSON.parse(readFileSync(0, "utf8"));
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
      path: "design/sa6/" + name + ".png",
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
        .locator("dialog[open],.sa-funnel,.mg-panel")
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
  await button("Sales").click();
  await expect(page.getByText("Add qualified gym")).toBeVisible();
  await views("sales");
  await page.setViewportSize({ width: 1440, height: 960 });

  await page.getByLabel("Stage filter").selectOption("demo");
  await page.getByLabel("Source contains").fill(slug.toUpperCase());
  await page.getByLabel("Due now").check();
  await button("Apply filters").click();
  await expect(page.getByLabel("Stage filter")).toHaveValue("demo");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText(slug);
  await page.getByText("Update activity").first().click();
  expect(
    await page.locator("article select[name=stage] option").allTextContents(),
  ).not.toContain("Paid");
  await page.getByText("Update activity").first().click();
  await page.getByText("Link a trial").first().click();
  await page.getByLabel("Gym slug").fill(slug);
  await button("Find trials").click();
  const candidate = page.locator(".sa-trial button[aria-pressed]").first();
  await expect(candidate).toContainText(slug);
  await candidate.click();
  await expect(button("Confirm trial link")).toBeVisible();
  for (const [width, height] of [
    [390, 844],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width, height });
    await button("Dark mode").click();
    await button("Confirm trial link").scrollIntoViewIfNeeded();
    await axe();
    await shot("link-" + width);
  }
  await page.getByLabel("Trial outcome").fill("Trial confirmed");
  const trialDate = page.getByLabel("Trial follow-up");
  await trialDate.evaluate((el) => { el.value = "10000-12-01T10:30"; });
  expect(await trialDate.evaluate((el) => el.validity.rangeOverflow)).toBe(true);
  await page.getByLabel("Trial follow-up").fill("2035-12-01T10:30");
  await button("Confirm trial link").click();
  await expect(page.getByText(/0 matched/)).toBeVisible();
  await page.getByLabel("Stage filter").selectOption("trial");
  await page.getByLabel("Due now").uncheck();
  await button("Apply filters").click();
  await expect(page.getByText(/Linked subscription/)).toBeVisible();
  await expect(page.getByText("Link a trial")).toHaveCount(0);
  await page.getByText("Recent activities").click();
  await expect(page.getByText(/Trial confirmed/)).toBeVisible();
  await shot("linked");
  await page.getByLabel("Source contains").fill("sa6-absent");
  await button("Apply filters").click();
  await expect(page.getByText(/0 matched/)).toBeVisible();
  await button("Reset").click();
  await expect(page.getByLabel("Stage filter")).toHaveValue("all");
  await page.getByText("Add qualified gym").click();
  await axe();
  const create = page.locator(".sa-create");
  const label = "Review " + slug;
  for (const [name, value] of Object.entries({
    gym: label, city: "Pune", source: slug + "-new", contact: "+919111000005",
    due: "2035-12-01T10:30",
  })) await create.locator('[name="' + name + '"]').fill(value);
  await button("Save lead").click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByLabel("Source contains").fill(slug + "-new");
  await button("Apply filters").click();
  const lead = page.locator("article").filter({ hasText: label });
  await expect(lead).toContainText("Qualified");
  for (const stage of ["conversation", "demo", "lost"]) {
    await lead.getByText("Update activity").click();
    await lead.locator("select").selectOption(stage);
    await lead.getByLabel("Outcome").fill("Review " + stage);
    if (stage !== "lost")
      await lead.locator('[name="due"]').fill("2035-12-02T11:00");
    await lead.getByText("Record activity").click();
    await expect(lead.locator(".mg-badge").first()).toHaveText(new RegExp(stage, "i"));
  }
  await expect(lead.getByText("Update activity")).toHaveCount(0);
  console.log("Oversized year rejected, lead created, conversation, demo and lost transitions passed");
  expect(calls).toContain("trialLookup");
  expect(errors).toEqual([]);
  console.log(
    "Combined filters, paid exclusion, trial selection, empty queue, reset and add form passed",
  );
} finally {
  await browser.close();
}
