/* global document */
import process from "node:process";
import { readFileSync } from "node:fs";
import console from "node:console";
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const [port, host, owner, branch, today, accounts] = JSON.parse(
  readFileSync(0, "utf8"),
);
if (
  !Number.isInteger(port) ||
  !/^test-[a-f0-9]+\.localhost$/.test(host) ||
  !owner
)
  throw Error("Local fixture required");
const url = "http://" + host + ":" + port;
const browser = await chromium.launch();
try {
  const admin = await browser.newContext();
  await admin.addCookies([
    { name: "gymos", value: owner, httpOnly: true, url },
  ]);
  async function api(context, data, status = 200) {
    const result = await context.request.post(url + "/api/access", {
      headers: { Origin: url },
      data,
    });
    expect(result.status()).toBe(status);
    if (status === 200) return result.json();
  }
  const context = await browser.newContext();
  const page = await context.newPage();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const check = async () => {
    await page.evaluate(() =>
      Promise.allSettled(document.getAnimations().map((a) => a.finished)),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= globalThis.innerWidth,
      ),
    ).toBe(true);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  };
  await page.goto(url + "/login");
  await page.locator("#email").fill(accounts[0].email);
  await page.locator("#password").fill(accounts[0].password);
  await button("Sign in").click();
  await page.getByText("Accept invitation", { exact: true }).click();
  await page.locator("#token").fill(accounts[0].token);
  await button("Accept").click();
  await page.getByRole("link", { name: "Open coach workspace" }).click();
  await expect(page.getByText("No active assignments today.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Finance" })).toHaveCount(0);
  const second = await browser.newContext();
  await api(second, {
    action: "login",
    email: accounts[1].email,
    password: accounts[1].password,
  });
  await api(second, { action: "accept", token: accounts[1].token });
  const staff = await api(admin, {
    action: "deskAdmin",
    branch,
    command: { op: "staff" },
  });
  const assign = (i, previous) =>
    api(admin, {
      action: "fitness",
      branch,
      command: {
        op: "assign",
        previous,
        member: "A101",
        trainer: staff.people.find((p) => p.email === accounts[i].email).id,
        start: today,
        end: new Date(Date.parse(today) + 30 * 86400000)
          .toISOString()
          .slice(0, 10),
      },
    });
  const first = await assign(0, null);
  await button("Refresh roster").click();
  await page.locator(".coach-row").press("Enter");
  await expect(page.locator(".coach-detail h2")).toBeFocused();
  await page.locator("#exercise").fill("Floor press");
  await page.locator("#instructions").fill("Controlled tempo");
  await button("Create exercise").click();
  await button("Add exercise").click();
  await button("Save draft").click();
  await expect(page.getByText("Revision 1 · Draft")).toBeVisible();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const theme of ["light", "dark"]) {
      await check();
      await page.evaluate(()=>globalThis.scrollTo(0,0));
      if (width !== 320)
        await page.screenshot({
          path: (process.env.RU5_SHOTS || "docs/evidence/role-ui/coach") + "/" + width + "-" + theme + ".png",
          fullPage: true,
        });
      await button(theme === "light" ? "Dark" : "Light").click();
    }
  }
  await button("Preview").click();
  await expect(page.getByText("Controlled tempo")).toBeVisible();
  await button("Publish plan").click();
  await expect(page.getByText("Revision 2 · Published")).toBeVisible();
  await button("Nutrition").click();
  await page.getByLabel("Nutrition guidance").fill("Lunch plan");
  await button("Save draft").click();
  await expect(page.getByText("Revision 1 · Draft")).toBeVisible();
  await button("Preview").click();
  await button("Publish plan").click();
  await expect(page.getByText("Revision 2 · Published")).toBeVisible();
  await button("Progress").click();
  await page.locator("#actual").fill("9,8,7");
  await button("Log session").click();
  await expect(page.getByText(/9, 8, 7 reps/)).toBeVisible();
  await page.locator("#reading").fill("71.25");
  await button("Save measurement").click();
  await expect(page.getByText("71.25 kg")).toBeVisible();
  await check();
  const sub = { member: "A101", assignment: first.id };
  await button("Nutrition").click();
  await page.getByLabel("Nutrition guidance").fill("Unsaved edit");
  await api(page.context(), {
    action: "fitness",
    branch,
    command: {
      ...sub,
      op: "nutrition",
      body: "Newer draft",
      effective: today,
      revision: 2,
      publish: false,
    },
  });
  await button("Save draft").click();
  await expect(page.locator("main [role=alert]")).toContainText("Revision changed");
  await expect(page.getByLabel("Nutrition guidance")).toHaveValue(
    "Unsaved edit",
  );
  await button("Reload member").click();
  await button("Private notes").click();
  await page.locator("#private-note").fill("PRIVATE TEST");
  await button("Save note").click();
  await expect(page.getByText("PRIVATE TEST")).toBeVisible();
  await check();
  await api(
    admin,
    { action: "fitness", branch, command: { op: "notes", ...sub } },
    403,
  );
  await page.locator("#private-note").fill("Late edit");
  const replacement = await assign(1, first.id);
  const denied = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/access") &&
      r.request().postDataJSON().command?.op === "note",
  );
  await button("Save note").click();
  expect((await denied).status()).toBe(403);
  await expect(page.locator("main [role=alert]")).toContainText(
    "Assignment or access changed",
  );
  await expect(page.locator(".coach-detail")).toHaveCount(0);
  await expect(page.getByText("PRIVATE TEST")).toHaveCount(0);
  await button("Refresh roster").click();
  await expect(page.getByText("No active assignments today.")).toBeVisible();
  const notes = await api(second, {
    action: "fitness",
    branch,
    command: { op: "notes", member: "A101", assignment: replacement.id },
  });
  expect(notes).toEqual([]);
  await page.goto(url + "/desk/members");
  await expect(page.getByText("Access restricted")).toBeVisible();
  console.log(
    "Coach invitation, scoped roster, 320/390/1440 themes and axe, plans, session, measurement, 409, private notes, reassignment 403 and desk denial passed",
  );
} finally {
  await browser.close();
}
