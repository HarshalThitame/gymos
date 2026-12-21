import { expect, test } from "@playwright/test";
test("each rendered document has a fresh script policy and working hydration", async ({
  page,
  baseURL,
}) => {
  const url = new URL("/", baseURL);
  url.hostname = "www.localhost";
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/violates.*content security policy/i.test(message.text()))
      violations.push(message.text());
  });
  const seen = new Set<string>();
  for (let i = 0; i < 2; i++) {
    const response = await page.goto(url.href);
    const headers = response!.headers();
    const policy = headers["content-security-policy"]!;
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    seen.add(nonce!);
    expect(
      await page
        .locator("script:not([src])")
        .first()
        .evaluate((node) => (node as HTMLScriptElement).nonce),
    ).toEqual(nonce);
    await page.getByRole("button", { name: "Check-ins" }).click();
    await expect(page.getByText("Check eligibility at the desk")).toBeVisible();
  }
  expect(seen.size).toBe(2);
  expect(violations).toEqual([]);
});
