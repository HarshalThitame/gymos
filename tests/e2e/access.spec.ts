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
    url.pathname = "/desk/memberships";
    expect((await page.goto(url.href))?.status()).toBe(404);
    url.pathname = "/desk/finance";
    expect((await page.goto(url.href))?.status()).toBe(404);
    url.pathname = "/desk/attendance";
    expect((await page.goto(url.href))?.status()).toBe(404);
    url.pathname = "/desk/reports";
    expect((await page.goto(url.href))?.status()).toBe(404);
  }
});

test("website routes reject reserved hosts", async ({ page, baseURL }) => {
  for (const path of [
    "/desk/website",
    "/plans",
    "/gallery",
    "/contact",
    "/trainers",
    "/",
  ]) {
    const url = new URL(path, baseURL);
    url.hostname = "accounts.localhost";
    expect((await page.goto(url.href))?.status()).toBe(404);
  }
});

test("member portal shell and install assets require a gym host", async ({
  request,
  baseURL,
}) => {
  for (const route of [
    "pass",
    "scan",
    "attendance",
    "receipts",
    "manifest.webmanifest",
    "sw.js",
    "icon?size=192",
  ]) {
    const url = new URL("/me/" + route, baseURL);
    expect((await request.get(url.href)).status()).toBe(404);
  }
});

test("leads and preferences reject platform hosts", async ({
  request,
  baseURL,
}) => {
  for (const path of ["/desk/leads", "/me/preferences"]) {
    const url = new URL(path, baseURL);
    url.hostname = "admin.localhost";
    expect((await request.get(url.href)).status()).toBe(404);
  }
});
