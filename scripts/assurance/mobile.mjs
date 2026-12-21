import { chromium, devices, expect } from "@playwright/test";
import console from "node:console";

const browser = await chromium.launch();
try {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({ ...devices["Pixel 7"] });
    await page.addInitScript(() => {
      const state = { paint: 0, shift: 0, interaction: 0 };
      globalThis.metrics = state;
      for (const type of [
        "largest-contentful-paint",
        "layout-shift",
        "event",
      ]) {
        new globalThis.PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (type === "largest-contentful-paint") state.paint = e.startTime;
            if (type === "layout-shift" && !e.hadRecentInput)
              state.shift += e.value;
            if (type === "event" && e.interactionId)
              state.interaction = Math.max(state.interaction, e.duration);
          }
        }).observe({ type, buffered: true, durationThreshold: 16 });
      }
    });
    await page.goto("http://www.localhost:3000/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Renewals" }).tap();
    await expect(page.getByText("See who expires next")).toBeVisible();
    await page.getByRole("button", { name: "Annual" }).tap();
    await expect(page.getByText("₹7,999", { exact: true })).toBeVisible();
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => globalThis.metrics);
    expect(m.paint).toBeGreaterThan(0);
    samples.push(m);
    await page.close();
  }
  console.log("Local Pixel 7 emulation, five fresh contexts", samples);
  for (const key of ["paint", "shift", "interaction"]) {
    console.log(
      key,
      "p75",
      samples.map((s) => s[key]).sort((a, b) => a - b)[3],
    );
  }
} finally {
  await browser.close();
}
