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
