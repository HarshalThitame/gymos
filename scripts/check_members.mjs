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
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(8000);
  await page
    .context()
    .addCookies([
      {
        name: "gymos",
        value: token,
        url: origin,
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  page.on("response", (r) => {
    if (r.url().endsWith("/api/access") && !r.ok())
      console.log("API", r.status());
  });
  await page.goto(origin + "/login");
  await button("Resume existing session").click();
  await page.getByText("Open members").click();
  await button("Add member").click();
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
} finally {
  await browser.close();
}
