import process from "node:process";
// Called only by the disposable local Auth fixture after owner MFA.
import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import console from "node:console";
import { Buffer } from "node:buffer";

const [port, host, token] = JSON.parse(readFileSync(0, "utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port))
  throw Error("Expected local fixture");
const origin = "http://" + host + ":" + port;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext()).newPage();
  await page.setViewportSize({ width: 360, height: 800 });
  page.setDefaultTimeout(8000);
  await page.context().addCookies([
    {
      name: "gymos",
      value: token,
      url: origin,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  async function setDeskTheme(dark) {
    const frame = page.locator(".desk-frame");
    const expected = dark ? "dark" : "light";
    if (await frame.getAttribute("data-theme") !== expected)
      await button(dark ? "Dark" : "Light").click();
    await expect(frame).toHaveAttribute("data-theme", expected);
  }
  const field = (name) => page.getByLabel(name, { exact: true });
  page.on("response", (r) => {
    if (r.url().endsWith("/api/access") && !r.ok())
      console.log("API", r.status());
  });
  await page.goto(origin + "/login");
  await page.getByText("Open members").click();
  const registration = process.argv[2] === "registration";
  if (registration) {
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const dark of [false, true]) {
        await setDeskTheme(dark);
        await button("Add member").click();
        const modal = page.getByRole("dialog");
        await expect(modal).toBeVisible();
        expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const audit = await new AxeBuilder({ page })
          .include("dialog[open]")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(audit.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
        if (process.env.GYMOS_REGISTRATION_SHOTS)
          await page.screenshot({
            path: process.env.GYMOS_REGISTRATION_SHOTS + "/" + width +
              (dark ? "-dark.png" : "-light.png"),
            animations: "disabled",
          });
        await button("Close").click();
      }
    }
    console.log("Registration dialog width and axe passed at 320, 390 and 1440 in both themes");
    await page.setViewportSize({ width: 360, height: 800 });
  }
  await button("Add member").click();
  if (registration) {
    const save = button("Save member");
    for (const [label, value] of [
      ["Member number", "M-003"],
      ["Full name", "Sachin Jadhav"],
      ["Phone number", "9876543212"],
    ]) {
      await save.click();
      await expect(field(label)).toBeFocused();
      expect(await field(label).evaluate((el) => el.validity.valueMissing)).toBe(true);
      await field(label).fill(value);
    }
    await save.click();
    await expect(page.getByRole("checkbox")).toBeFocused();
    await page.getByRole("checkbox").check();
    await field("Member number").fill("@bad");
    await save.click();
    await expect(field("Member number")).toBeFocused();
    await field("Member number").fill("M-003");
    await field("Phone number").fill("12345");
    await save.click();
    await expect(page.getByText(/Check the member number/)).toBeVisible();
    await button("Close").click();
    console.log("Required fields, adult confirmation, invalid ID and short phone blocked");
    await button("Add member").click();
  }
  await field("Member number").fill("M-001");
  await field("Full name").fill("Ravi Patil");
  await field("Phone number").fill("9876543210");
  await page.getByRole("checkbox").check();
  await button("Save member").click();
  await expect(page.getByText("Ravi Patil")).toBeVisible();
  expect(
    await page.evaluate(() => globalThis.document.documentElement.scrollWidth),
  ).toBe(360);
  if (process.env.GYMOS_FIXTURE_SHOTS)
    await page.screenshot({
      path: process.env.GYMOS_FIXTURE_SHOTS + "/mobile.png",
      fullPage: true,
    });
  await button("Add member").click();
  await field("Member number").fill("M-001");
  await field("Full name").fill("Duplicate Test");
  await field("Phone number").fill("9876543211");
  await page.getByRole("checkbox").check();
  await button("Save member").click();
  await expect(page.getByText(/Member number already in use/)).toBeVisible();
  await button("Close").click();
  await page.reload();
  await expect(page.getByText("Ravi Patil")).toBeVisible();
  await expect(page.getByText("Duplicate Test")).toHaveCount(0);
  console.log("Duplicate member number rejected and original preserved on reload");
  await button("Edit").click();
  await field("Full name").fill("रवी पाटील");
  await button("Save member").click();
  await expect(page.getByText("रवी पाटील")).toBeVisible();
  await button("Archive").click();
  await button("Confirm archive").click();
  await expect(page.getByText("Member archived.")).toBeVisible();
  await field("Status").selectOption("archived");
  await button("Restore").click();
  await button("Confirm restore").click();
  await expect(page.getByText("Member restored.")).toBeVisible();
  await field("Status").selectOption("active");
  if (registration) {
    await expect(page.getByText("रवी पाटील")).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await button("Add member").click();
    await field("Member number").fill("m-002");
    await field("Full name").fill("Anita Rao");
    await field("Phone number").fill("+91 98765 43210");
    await page.getByRole("checkbox").check();
    await button("Save member").click();
    const review = page.getByRole("checkbox", { name: /I reviewed shared/ });
    await expect(review).toBeVisible();
    await button("Save member").click();
    await expect(review).toBeFocused();
    await review.check();
    await button("Save member").click();
    await expect(page.getByText("Anita Rao")).toBeVisible();
    await page.reload();
    for (const query of ["Anita Rao", "M-002", "9876543210"]) {
      await field("Find members").fill(query);
      const result = page.waitForResponse((response) =>
        response.url().endsWith("/api/access") &&
        response.request().postData()?.includes(query) && response.ok(),
      );
      await button("Search").click();
      await result;
      await expect(page.getByText("रवी पाटील")).toHaveCount(query === "9876543210" ? 1 : 0);
      await expect(page.getByRole("table").getByText("Anita Rao")).toBeVisible();
    }
    console.log("Edit, archive, restore, shared phone confirmation, reload and search passed");
    await browser.close();
    process.exit(0);
  }
  await button("Import").click();
  const file = field("Choose a file");
  const csv =
    "member_no,name,phone,status\nM-002,Anita Rao,9876543210,active\n";
  const attach = (body) =>
    file.setInputFiles({
      name: "fixture.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(body),
    });
  await attach(csv + "M-003,Bad,123,active");
  await button("Preview file").click();
  await expect(page.getByText(/Record 2: Invalid/)).toBeVisible();
  await attach(csv);
  await button("Preview file").click();
  await page.getByText(/I reviewed shared/).click();
  await page.getByText(/I confirm all/).click();
  await button("Confirm import").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("table").getByText("Anita Rao")).toBeVisible();
  await expect(page.getByText("Anita Rao")).toBeVisible();
  await field("Find members").fill("M-002");
  await expect(field("Find members")).toHaveValue("M-002");
  await button("Search").click();
  await expect(page.getByText("रवी पाटील")).toHaveCount(0);
  await expect(page.getByText("Anita Rao")).toBeVisible();
  await page.setViewportSize({ width: 1250, height: 800 });
  await page.getByText("Clear search").click();
  await expect(page.getByText("रवी पाटील")).toBeVisible();
  if (process.env.GYMOS_FIXTURE_SHOTS)
    await page.screenshot({
      path: process.env.GYMOS_FIXTURE_SHOTS + "/desktop.png",
      fullPage: true,
    });
  for (const format of ["csv", "xlsx"]) {
    await field("Export format").selectOption(format);
    const pending = page.waitForEvent("download");
    await button("Export results").click();
    const download = await pending;
    const bytes = readFileSync(await download.path());
    expect(download.suggestedFilename()).toBe("members." + format);
    if (format === "csv") {
      expect(bytes.toString()).toContain("Anita Rao");
      expect(bytes.toString()).toContain("रवी पाटील");
    } else expect(bytes.subarray(0, 2).toString()).toBe("PK");
    await button("Import").click();
    await file.setInputFiles({
      name: "export." + format,
      mimeType: "application/octet-stream",
      buffer: bytes,
    });
    await button("Preview file").click();
    await expect(page.getByText(/Member number already in use/)).toHaveCount(2);
    await button("Close").click();
  }
  console.log(
    "Member UI CRUD, shared phone review, atomic import rejection and CSV/XLSX re-preview passed",
  );
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole("link", { name: "Memberships" }).click();
  await field("Plan code").fill("BASE");
  await field("Duration").fill("1");
  await field("Price (₹)").fill("999.50");
  await button("Create plan").click();
  await expect(page.getByText(/BASE · v1/)).toBeVisible();
  await field("Member number").fill("M-001");
  await button("Find member").click();
  await button("Request membership").click();
  await expect(page.getByText("pending", { exact: true })).toBeVisible();
  await page.getByText("Manage period").click();
  await field("Reason").fill("Fixture cancellation");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    await setDeskTheme(width === 1280);
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  await button("Apply change").click();
  await expect(page.getByText("cancelled", { exact: true })).toBeVisible();
  console.log(
    "Membership request, cancellation, responsive layouts and axe passed",
  );
  await button("Request membership").click();
  await expect(page.getByText("pending", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Finance", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Finance", exact: true }),
  ).toBeVisible();
  await field("Member number").fill("M-001");
  await button("Find account").click();
  await button("Issue invoice").click();
  await expect(page.getByText("Balance ₹999.50")).toBeVisible();
  for (const [amount, reference] of [
    ["600", "UPI-A"],
    ["399.50", "UPI-B"],
  ]) {
    await page.getByText("Record payment", { exact: true }).click();
    const payment = page
      .locator("form")
      .filter({ has: button("Post receipt") });
    await payment.getByLabel("Method").selectOption("upi");
    await payment.getByLabel("Amount (₹)").fill(amount);
    await payment.getByLabel("Unique payment reference").fill(reference);
    await payment.getByRole("checkbox").check();
    await button("Post receipt").click();
    await expect(page.getByText(new RegExp(reference))).toBeVisible();
    await expect(
      page.getByText(amount === "600" ? "pending" : "active", { exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByText("Balance ₹0.00")).toBeVisible();
  await page.getByText("Record refund up to ₹399.50").click();
  const refund = page.locator("form").filter({ has: button("Post refund") });
  await refund.getByLabel("Amount (₹)").fill("100");
  await refund.getByLabel("Refund evidence").fill("R-1");
  await refund.getByLabel("Reason").fill("Returned cash");
  await button("Post refund").click();
  await expect(page.getByText("Balance ₹100.00")).toBeVisible();
  await page.getByText("Adjust invoice", { exact: true }).click();
  await field("Signed change (₹)").fill("-100");
  await page
    .locator("form")
    .filter({ has: button("Post adjustment") })
    .getByLabel("Reason")
    .fill("Fee correction");
  await button("Post adjustment").click();
  await expect(page.getByText("Balance ₹0.00")).toBeVisible();
  await page.getByText("New expense", { exact: true }).click();
  const expense = page
    .locator("form")
    .filter({ has: button("Record expense") });
  await expense.getByLabel("Category").fill("Repairs");
  await expense.getByLabel("Amount (₹)").fill("120");
  await expense.getByLabel("Evidence reference").fill("EXP-1");
  await expense.getByLabel("Reason").fill("Bike parts");
  await button("Record expense").click();
  await expect(page.getByText(/EXP-1/)).toBeVisible();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    await setDeskTheme(width === 1280);
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  console.log(
    "Finance invoice, partial and final receipts, refund, adjustment, expense and axe passed",
  );
  await page.getByRole("link", { name: "Attendance", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Attendance", exact: true }),
  ).toBeVisible();
  await field("Member number").fill("M-001");
  await button("Check in").click();
  await expect(button("Check out M-001")).toBeVisible();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await setDeskTheme(width === 1280);
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  await button("Check out M-001").click();
  await expect(button("Check out M-001")).toHaveCount(0);
  await button("Start QR display").click();
  await expect(
    page.getByAltText("Rotating branch check-in QR code"),
  ).toBeVisible();
  await button("Back to desk").click();
  await button("Revoke display").click();
  await expect(page.getByText("Display revoked")).toBeVisible();
  console.log(
    "Authenticated attendance, responsive axe, exit and QR display passed",
  );
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  const totals = page.getByRole("region", { name: "Period totals" });
  await expect(totals).toContainText("Net collections₹899.50");
  await expect(totals).toContainText("Check-ins1");
  await expect(totals).toContainText("Expenses₹120.00");
  await expect(page.locator(".trend svg").first()).toBeVisible();
  await field("Chart metric").selectOption("visits");
  await page.getByText("Daily figures", { exact: true }).first().click();
  await expect(
    page.getByRole("table", { name: "Daily figures" }).getByRole("row"),
  ).toHaveCount(8);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await setDeskTheme(width === 1280);
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    const { default: AxeBuilder } = await import("@axe-core/playwright");
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  await field("From").fill("2001-01-01");
  await button("Apply dates").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "92 days",
  );
  await field("Through").fill("2001-01-01");
  await button("Apply dates").click();
  await expect(page.getByText(/No activity in this period/)).toBeVisible();
  await button("Last 7 days").click();
  await expect(totals).toContainText("Net collections₹899.50");
  console.log(
    "Report reconciliation, chart, date ranges, responsive table and axe passed",
  );
  if (process.argv[2] === "owner-journey") {
    await browser.close();
    process.exit(0);
  }
  await page.goto(origin + "/desk/website");
  await field("Gym name").fill("Peak Club");
  await field("Opening hours").fill("6 am to 10 pm");
  await field("Public phone").fill("9000000001");
  await field("Address").fill("Pune, Maharashtra");
  await field("Plans and prices").fill("Monthly ₹999 | Annual ₹9999");
  await field("Site description").fill("Strength training in Pune");
  await button("Save draft").click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  const visitor = await (await browser.newContext()).newPage();
  expect((await visitor.goto(origin + "/?preview=1")).status()).toBe(404);
  await page
    .locator("input[type=file]")
    .nth(1)
    .setInputFiles({
      name: "bad.png",
      mimeType: "image/png",
      buffer: Buffer.from("fake"),
    });
  await expect(page.getByText(/smaller JPEG/)).toBeVisible();
  await page
    .locator("input[type=file]")
    .nth(1)
    .setInputFiles({
      name: "gym.png",
      mimeType: "image/png",
      buffer: await page.screenshot({
        clip: { x: 0, y: 0, width: 100, height: 90 },
      }),
    });
  await expect(page.getByAltText("Gym facilities")).toBeVisible();
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const theme of ["Performance", "Luxury"]) {
    if (theme === "Luxury") {
      await page
        .getByRole("combobox", { name: "Template" })
        .selectOption(theme);
      await field("Headline").fill("Luxury training");
      await button("Save draft").click();
      await expect(page.getByText("Draft saved.")).toBeVisible();
      await visitor.reload();
      await expect(
        visitor.getByRole("heading", { name: "Train with us" }),
      ).toBeVisible();
    }
    await button("Publish saved draft").click();
    await expect(page.getByText("Website published.")).toBeVisible();
    const response = await visitor.goto(origin);
    expect(response.headers()["cache-control"]).toContain("no-store");
    await expect(visitor.locator("." + theme)).toBeVisible();
    for (const target of [page, visitor]) {
      for (const width of [320, 1280]) {
        await target.setViewportSize({ width, height: 850 });
        expect(
          await target.evaluate(
            () => globalThis.document.documentElement.scrollWidth,
          ),
        ).toBe(width);
        const result = await new AxeBuilder({ page: target })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(
          result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        ).toEqual([]);
        if (
          target === visitor &&
          width === 1280 &&
          process.env.GYMOS_FIXTURE_SHOTS
        )
          await visitor.screenshot({
            path: process.env.GYMOS_FIXTURE_SHOTS + "/" + theme + ".png",
          });
      }
    }
  }
  await visitor.goto(origin + "/contact");
  await visitor.getByLabel(/Mobile number/).fill("9000000002");
  await visitor.getByLabel(/Which plan/).fill("Annual membership");
  await visitor.getByRole("checkbox").check();
  await visitor.getByRole("button", { name: "Send enquiry" }).click();
  await expect(visitor.getByText(/Enquiry sent/)).toBeVisible();
  await page.reload();
  await page.getByText("Recent enquiries (1)").click();
  await expect(page.getByText(/Annual membership/)).toBeVisible();
  await button("Unpublish").click();
  await expect(page.getByText("Website offline.")).toBeVisible();
  expect((await visitor.goto(origin)).status()).toBe(404);
  console.log(
    "Templates, draft privacy, media, responsive axe, enquiry and unpublish passed",
  );
  await page.goto(origin + "/desk/leads");
  await expect(page.getByText("Annual membership")).toBeVisible();
  await page.getByText("Record activity").click();
  await page
    .getByRole("combobox", { name: "Stage", exact: true })
    .selectOption("contacted");
  await field("Contact note").fill("Requested a tour");
  await field("Next follow-up (IST)").fill(
    new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  );
  await button("Save activity").click();
  await expect(page.getByText("Activity saved.")).toBeVisible();
  await page.getByText("Recent activity").click();
  await expect(page.getByText(/Requested a tour/)).toBeVisible();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await setDeskTheme(width === 1280);
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    if (process.env.GYMOS_FIXTURE_SHOTS)
      await page.screenshot({
        path: process.env.GYMOS_FIXTURE_SHOTS + "/leads-" + width + ".png",
      });
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  console.log(
    "Lead capture, assignment, follow-up, history, responsive and axe passed",
  );
  await page.goto(origin + "/desk/subscription");
  await expect(page.getByText(/Growth · trialing/i)).toBeVisible();
  await page
    .getByRole("combobox", { name: "Billing cycle" })
    .selectOption("annual");
  await expect(page.getByText(/7,999/)).toBeVisible();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await setDeskTheme(width === 1280);
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(width);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
  console.log("Subscription annual prices, responsive and axe passed");
} finally {
  await browser.close();
}
