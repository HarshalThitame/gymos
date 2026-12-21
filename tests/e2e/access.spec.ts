import { expect, test } from "@playwright/test";

test("untrusted host and forged origin fail closed", async ({
  page,
  request,
}) => {
  const response = await page.goto("/login");
  expect(response?.status()).toBe(404);
  const result = await request.post("/api/access", {
    headers: { Origin: "https://other.example.org" },
    data: { action: "session" },
  });
  expect(result.status()).toBe(403);
  expect(result.headers()["cache-control"]).toContain("no-store");
});

test("signup is scoped to the accounts host", async ({ page, baseURL }) => {
  expect((await page.goto("/signup"))?.status()).toBe(404);
  const url = new URL("/signup", baseURL);
  url.hostname = "accounts.localhost";
  await page.goto(url.href);
  await expect(
    page.getByRole("heading", { name: "Create your owner account" }),
  ).toBeVisible();
  await page.getByText("Already registered? Sign in").click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("directory rejects non-gym hosts", async ({ page, baseURL }) => {
  for (const host of ["127.0.0.1", "accounts.localhost", "admin.localhost"]) {
    const url = new URL("/desk/members", baseURL);
    url.hostname = host;
    expect((await page.goto(url.href))?.status()).toBe(404);
  }
});
