import { expect, test, type Page } from "@playwright/test";

const branch = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const gym = process.env.NAV_GYM;
const day = "2026-12-29";

function host(base: string | undefined, domain: string, path: string) {
  const url = new URL(path, base);
  url.hostname = domain;
  return url.href;
}

async function fixtures(page: Page, role: string) {
  const actions: string[] = [];
  const grant = {
    role,
    id: branch,
    code: "TEST",
    directory: true,
    reports: true,
    website: false,
    leads: false,
  };
  await page.route("**/api/access", async (route) => {
    const { action, command } = route.request().postDataJSON();
    actions.push(action);
    const json =
      action === "session"
        ? role === "platform"
          ? { state: "platform", factors: [] }
          : { state: "gym", grants: [grant] }
        : action === "members"
          ? {
              rows: [
                {
                  id,
                  name: "Sample member",
                  member_no: "M1",
                  status: "active",
                  phone: "",
                  visits: 0,
                },
              ],
              total: 1,
              used: 1,
              cap: 10,
              today: day,
              zone: "Asia/Kolkata",
            }
          : action === "portal"
            ? {
                visits: [],
                receipts: [],
                dues: 0,
                expires: Date.now() / 1000 + 300,
              }
            : action === "dashboard" && role === "trainer"
              ? {
                  view: "trainer",
                  branch,
                  days: [],
                  rows: [],
                  next: null,
                  source: "database",
                  unit: "INR-paise",
                  zone: "Asia/Kolkata",
                  asOf: new Date().toISOString(),
                  from: day,
                  to: day,
                  today: day,
                  metrics: {
                    assigned: 1,
                    drafts: 0,
                    scheduledWorkouts: 0,
                    workoutDays: 0,
                  },
                }
              : action === "fitness"
                ? command.op === "roster"
                  ? [
                      {
                        assignment: id,
                        name: "Sample trainee",
                        member: "M1",
                        start: day,
                        end: "2027-01-20",
                      },
                    ]
                  : command.op === "history"
                    ? { visits: [], plans: [], entries: [], trends: [] }
                    : []
                : null;
    await route.fulfill({ json: json ?? {}, status: json ? 200 : 503 });
  });
  return actions;
}

test("admin preserves history, filters and account origin", async ({
  page,
  baseURL,
}) => {
  test.skip(!process.env.GYMOS_RUNTIME_URL, "Needs local runtime URL");
  const actions = await fixtures(page, "platform");
  const url = host(baseURL, "admin.localhost", "/login");
  await page.goto(url);
  await page.getByText("Resume existing session").click();
  await page.getByText("Open Super Admin").click();
  await expect(page.locator("h1")).toHaveText("Platform Overview");
  const start = await page.evaluate(() => history.length);
  await page
    .getByRole("button", { name: "Subscriptions", exact: true })
    .first()
    .click();
  const status = page.getByRole("combobox", { name: "Subscription status" });
  const value = (await status.selectOption({ index: 1 }))[0]!;
  await page
    .getByRole("button", { name: "Support", exact: true })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("Support");
  expect(await page.evaluate(() => history.length)).toBe(start + 2);
  await page.goBack();
  await expect(status).toHaveValue(value);
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Platform Overview");
  await page.goForward();
  await expect(status).toHaveValue(value);
  await page.reload();
  await expect(status).toHaveValue(value);
  await page.goForward();
  await expect(page.locator("h1")).toHaveText("Support");
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Support");
  await page.getByRole("button", { name: /Super Admin profile/ }).click();
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Support");
  expect(actions).not.toContain("logout");
});

test("login checks the cookie and rejects expired sessions", async ({
  page,
  baseURL,
}) => {
  test.skip(!process.env.GYMOS_RUNTIME_URL, "Needs local runtime URL");
  const url = host(baseURL, "admin.localhost", "/login");
  await page.context().addCookies([{ name: "gymos", value: "test", url }]);
  await fixtures(page, "platform");
  await page.goto(url);
  await expect(page.locator("h1")).toHaveText("Platform Overview");
  await page.route("**/api/access", (r) =>
    r.fulfill({ status: 401, json: {} }),
  );
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(host(baseURL, "admin.localhost", "/admin?view=support"));
  await expect(page.getByText(/Access unavailable/)).toBeVisible();
});

test.describe("local gym", () => {
  test.skip(
    !gym?.endsWith(".localhost"),
    "Set NAV_GYM to a verified local gym",
  );
  for (const role of ["owner", "manager", "reception"]) {
    test(
      role + " keeps directory status on reload",
      async ({ page, baseURL }) => {
        await fixtures(page, role);
        await page.goto(host(baseURL, gym!, "/desk/members"));
        const status = page.getByLabel("Status", { exact: true });
        await status.selectOption("all");
        await expect(page).toHaveURL(/status=all/);
        await page.reload();
        await expect(status).toHaveValue("all");
        if (role === "owner") {
          await page.getByRole("button", { name: /Sample member/ }).click();
          await expect(page.getByText("Member details")).toBeVisible();
          await page.goBack();
          await expect(page.getByText("Member details")).toHaveCount(0);
          await expect(status).toHaveValue("all");
        }
      },
    );
  }
  test("trainer restores roster and selected tab", async ({
    page,
    baseURL,
  }) => {
    await fixtures(page, "trainer");
    await page.goto(host(baseURL, gym!, "/coach"));
    await page.getByRole("button", { name: /Sample trainee/ }).click();
    await page.getByRole("button", { name: "Nutrition", exact: true }).click();
    await expect(page).toHaveURL(/tab=Nutrition/);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Nutrition", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(
      page.getByRole("button", { name: "Workout", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).toHaveURL(/\/coach$/);
    await expect(page.getByText("Member workspace")).toBeVisible();
  });
  test("member returns from receipts to visits", async ({ page, baseURL }) => {
    await fixtures(page, "member");
    await page.goto(host(baseURL, gym!, "/me/attendance"));
    await page.locator('a[href="/me/receipts"]').click();
    await expect(page.getByText(/Recent receipts/)).toBeVisible();
    await page.goBack();
    await expect(page.getByText(/Recent visits/)).toBeVisible();
  });
});

test("a transient connection failure is distinct from a revoked grant", async ({
  page,
  baseURL,
}) => {
  test.skip(!process.env.GYMOS_RUNTIME_URL, "Needs local runtime URL");
  await fixtures(page, "platform");
  await page.route(
    "**/api/access",
    (r) => r.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  await page.goto(host(baseURL, "admin.localhost", "/admin?view=support"));
  await expect(page.getByText(/Could not verify your session/)).toBeVisible();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Support");
  await page
    .getByRole("button", { name: "Subscriptions", exact: true })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("Subscriptions");
  await page.route("**/api/access", (r) =>
    r.fulfill({ status: 403, json: {} }),
  );
  await page.evaluate(() => {
    const channel = new BroadcastChannel("gymos-session");
    channel.postMessage("logout");
    channel.close();
  });
  await expect(page.getByText(/Access unavailable/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Support" })).toHaveCount(0);
});

test("gym details and pagination return to the filtered list", async ({
  page,
  baseURL,
}) => {
  test.skip(!process.env.GYMOS_RUNTIME_URL, "Needs local runtime URL");
  await fixtures(page, "platform");
  await page.route("**/api/access", (r) => {
    const { command } = r.request().postDataJSON();
    if (command?.op !== "gymDirectory") return r.fallback();
    return r.fulfill({
      json: {
        counts: { total: 21, enabled: 21, suspended: 0, trials: 0 },
        matched: 21,
        rows: [
          {
            id,
            slug: "example",
            name: "Example",
            active: true,
            status: "trial",
            created_at: day,
          },
        ],
      },
    });
  });
  await page.goto(host(baseURL, "admin.localhost", "/admin?view=gyms"));
  const search = page.getByRole("searchbox");
  await search.fill("Example");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "View details" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(page.url()).not.toContain("Example");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Support", exact: true })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("Support");
  await page.goBack();
  await expect(search).toHaveValue("Example");
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
});
