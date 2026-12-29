import process from "node:process";
/* global performance */
// Run only against a compiled local app and its disposable Supabase project.
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomInt, randomBytes } from "node:crypto";
import console from "node:console";
const gym = "Demo-" + randomBytes(8).toString("hex");
const phone = "9" + randomInt(100000000, 1000000000);
const port = Number(process.argv[2] || 3430);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid local port");
const origin = `http://www.localhost:${port}`;
function sql(input) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_gymos",
      "psql",
      "-U",
      "postgres",
      "-XqAt",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input, encoding: "utf8" },
  ).trim();
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.goto(origin + "/");
  await page.waitForLoadState("networkidle");
  const bytes = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .reduce((sum, r) => sum + r.transferSize, 0),
  );
  console.log("Cold local mobile homepage subresource transfer bytes", bytes);
  const catalog = JSON.parse(
    sql(
      "select json_agg(json_build_array(p.code,p.monthly_paise,p.annual_paise,pf.quota) order by p.monthly_paise) from gymos.saas_plans p join gymos.saas_plan_features pf on p.id=pf.plan_id join gymos.saas_features f on f.id=pf.feature_id where p.available and f.key='members'",
    ),
  );
  for (const cycle of [1, 2]) {
    if (cycle === 2) await page.getByRole("button", { name: "Annual" }).click();
    for (const row of catalog) {
      const card = page
        .locator("article")
        .filter({
          has: page.getByRole("heading", {
            name: new RegExp("^" + row[0] + "$", "i"),
          }),
        });
      await expect(card.locator("strong")).toHaveText(
        "₹" + (row[cycle] / 100).toLocaleString("en-IN"),
      );
      await expect(card).toContainText("Up to " + row[3] + " active members");
    }
  }
  await page.goto(origin + "/demo");
  await page.getByLabel("Gym name").fill(gym);
  await page.getByLabel("City").fill("Pune");
  await page.getByLabel("Indian mobile number").fill("+91" + phone);
  await page.getByLabel("What do you need?").fill("Import directory");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Request a call" }).click();
  await expect(page.getByText(/Request received/)).toBeVisible();
  const post = (extra = {}) =>
    page.request.post(origin + "/api/demos", {
      headers: { Origin: origin },
      data: {
        gym,
        city: "Pune",
        phone,
        needs: "Import directory",
        consent: true,
        channel: "demo",
        companyUrl: "",
        ...extra,
      },
    });
  expect((await post({ companyUrl: "spam" })).status()).toBe(400);
  expect((await post({ consent: false })).status()).toBe(400);
  const replies = await Promise.all([post(), post(), post()]);
  expect(replies.map((r) => r.status()).sort()).toEqual([202, 202, 429]);
  expect(
    sql(
      "select count(*) from gymos.sales_leads where gym='" +
        gym +
        "' and contact='+91" +
        phone +
        "' and stage='qualified' and source='web-demo' and callback_consent_at is not null",
    ),
  ).toBe("1");
  console.log(
    "Catalog, mobile demo, qualified lead, consent, duplicate and throttle passed",
  );
} finally {
  await browser.close();
  sql(
    "delete from gymos.sales_leads where gym='" +
      gym +
      "' and contact='+91" +
      phone +
      "' and source='web-demo'",
  );
}
