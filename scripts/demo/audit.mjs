import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import console from "node:console";
import process from "node:process";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const sessions = JSON.parse(readFileSync(0, "utf8"));
const dir = "playwright-report/demo-review";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const checks = [];
try {
  for (const [name, [origin, token]] of Object.entries(sessions)) {
    if (
      !/^http:\/\/(admin|demo-(pulse|peak|forge))\.localhost:3000$/.test(origin)
    )
      throw Error("Loopback only");
    const context = await browser.newContext({ reducedMotion: "reduce" });
    await context.addCookies([
      {
        name: "gymos",
        value: token,
        url: origin,
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    const page = await context.newPage();
    const paths =
      name === "admin"
        ? ["/admin", "/admin#Sales", "/admin#Support", "/admin#Audit"]
        : name === "member"
          ? [
              "/me/pass",
              "/me/attendance",
              "/me/receipts",
              "/me/scan",
              "/me/preferences",
            ]
          : name === "forge"
            ? [
                "/login",
                ...[
                  "overview",
                  "staff",
                  "settings",
                  "reports",
                  "members",
                  "memberships",
                  "finance",
                  "attendance",
                  "leads",
                  "website",
                  "subscription",
                  "support",
                ].map((p) => "/desk/" + p),
              ]
            : ["/desk/reports"];
    for (const path of paths) {
      const errors = [];
      const record = (r) => {
        if (r.status() >= 400) errors.push(r.status());
      };
      page.on("response", record);
      await page.goto(origin + path, { waitUntil: "networkidle" });
      if (path.includes("#")) {
        await page
          .getByRole("button", { name: path.split("#")[1], exact: true })
          .click();
        await page.getByText("All times in IST").waitFor();
      }
      if (path === "/login") {
        await page.getByText("Resume existing session").click();
        await page.getByText("Open members").waitFor({ timeout: 7000 });
        for (const link of [
          "reports",
          "attendance",
          "finance",
          "memberships",
          "website",
          "leads",
        ]) {
          await page
            .locator('a[href="/desk/' + link + '"]')
            .first()
            .waitFor({ timeout: 4000 });
        }
      }
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        await page.waitForTimeout(250);
        const result = await page.evaluate(() => ({
          width: globalThis.document.documentElement.scrollWidth,
          heading: globalThis.document.querySelector("h1")?.innerText,
          body: globalThis.document.body.innerText.slice(0, 160),
        }));
        const { violations } = await new AxeBuilder({ page }).analyze();
        const issues = violations.map((v) => [
          v.id,
          v.nodes.slice(0, 2).map((n) => n.target),
        ]);
        const row = {
          name,
          path,
          width,
          ...{ actual: result.width, heading: result.heading },
          errors: [...errors],
          issues,
        };
        checks.push(row);
        console.log(
          name,
          path,
          width,
          result.width,
          result.heading,
          JSON.stringify(errors),
          JSON.stringify(issues),
          width === 320 ? result.body.slice(0, 65) : "",
        );
        await page.screenshot({
          path:
            dir +
            "/" +
            name +
            "-" +
            path.split("/").pop() +
            "-" +
            width +
            ".png",
          fullPage: false,
        });
      }
      page.off("response", record);
    }
    await context.close();
  }
} finally {
  writeFileSync(dir + "/audit.json", JSON.stringify(checks, null, 2));
  await browser.close();
}
if (
  checks.some((r) => r.errors.length || r.issues.length || r.actual > r.width)
)
  process.exitCode = 1;
