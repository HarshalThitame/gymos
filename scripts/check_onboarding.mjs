import { chromium, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import process from "node:process";
import console from "node:console";
import sharp from "sharp";

const port = Number(process.argv[2] || 3430);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid local port");
const memberMode = process.argv[3] === "--member";
const root = "http://accounts.localhost:" + port;
const slug = "test-" + randomBytes(6).toString("hex");
const email = slug + "@example.org";
const password = randomBytes(22).toString("hex");
function sql(command) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_gymos",
      "psql",
      "-XqAt",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: command, encoding: "utf8" },
  ).trim();
}
if (sql(`select count(*) from auth.users where email='${email}'`) !== "0")
  throw Error("Fixture collision");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 820 } });
  page.setDefaultTimeout(12000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const input = (label, value) => page.getByLabel(label).fill(value);
  page.on("response", (r) => {
    if (r.url().endsWith("/api/access"))
      console.log("Access response", r.status());
  });
  await page.goto(root + (memberMode ? "/signup?member=1" : "/signup"));
  await input("Email address", email);
  await input("Password", password);
  await click("Send verification email");
  await page.getByLabel("Email code").waitFor();
  let message;
  for (let i = 0; i < 20 && !message; i++) {
    const box = await (
      await globalThis.fetch("http://127.0.0.1:55324/api/v1/messages")
    ).json();
    message = box.messages.find((m) => m.To.some((a) => a.Address === email));
    if (!message) await page.waitForTimeout(300);
  }
  if (!message) throw Error("No confirmation email");
  const mail = await (
    await globalThis.fetch(
      "http://127.0.0.1:55324/api/v1/message/" + message.ID,
    )
  ).json();
  const otp = mail.Text.match(/\b\d{6}\b/)?.[0];
  if (!otp) throw Error("Missing OTP");
  await input("Email code", otp);
  await click("Verify email");
  await page.getByText("Email verified.", { exact: false }).waitFor();
  if (memberMode) {
    await expect(page.getByText(/Continue on your gym/)).toBeVisible();
    expect(
      sql(
        `select count(*) from gymos.owner_signups s join auth.users u on u.id=s.profile_id where u.email='${email}'`,
      ),
    ).toBe("0");
    console.log("Member email verification without owner setup passed");
  } else {
    await input("Email address", email);
    await input("Password", password);
    await click("Sign in");
    await click("Set up authenticator");
    const secret = await page.locator("code").innerText();
    const code = execFileSync(
      "python3",
      [
        "-c",
        `import sys,base64,hmac,time,struct
s=sys.stdin.read()
d=hmac.digest(base64.b32decode(s+"="*(-len(s)%8)),struct.pack(">Q",int(time.time())//30),"sha1")
i=d[-1]&15
print("%06d"%((int.from_bytes(d[i:i+4],"big")&0x7fffffff)%1000000))`,
      ],
      { input: secret, encoding: "utf8" },
    ).trim();
    await input("6-digit code", code);
    await click("Verify");
    await input("Gym name", "Sample Fitness");
    await input("Gym address", slug);
    await input("First branch name", "Kothrud");
    await input("Street address", "Test Road, Pune 411038");
    await click("Save and continue");
    await page.getByText("Choose a trial plan").waitFor();
    await page.reload();
    await click("Resume existing session");
    await page.getByText("Choose a trial plan").waitFor();
    console.log("Email verification, MFA, saved draft and resume passed");
    const plan = await page.locator('input[type="radio"]:checked').inputValue();
    await click("Start 14-day trial");
    await page.getByText("Make it yours").waitFor();
    const retry = await page.request.post(root + "/api/access", {
      headers: { Origin: root },
      data: { action: "activate", plan, revision: 1 },
    });
    expect(retry.status()).toBe(200);
    expect((await retry.json()).setup.cap).toBe(300);
    const logo = await sharp({
      create: { width: 96, height: 96, channels: 3, background: "teal" },
    })
      .png()
      .toBuffer();
    await page
      .locator("input[type=file]")
      .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
    await click("Save branding");
    await page.getByText("Owner workspace").waitFor();
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      ),
    ).toBe(360);
    const verify = sql(
      `select count(*) from gymos.tenants t join gymos.branches b on b.tenant_id=t.id join gymos.tenant_users u on u.tenant_id=t.id join gymos.saas_subscriptions s on s.tenant_id=t.id join gymos.tenant_settings c on c.tenant_id=t.id where t.slug='${slug}' and octet_length(c.logo_webp)>0 and s.trial_end-s.created_at=interval '336 hours'`,
    );
    expect(verify).toBe("1");
    await page.reload();
    await click("Resume existing session");
    await page.getByText("Owner workspace").waitFor();
    await click("Sign in at " + slug + ".localhost");
    await page.waitForURL("http://" + slug + ".localhost:" + port + "/login");
    await page.getByLabel("Email address").waitFor();
    console.log(
      "Trial retry, single provisioning, logo, workspace and gym login host passed",
    );
  }
} finally {
  await browser.close();
  sql(`begin; set local search_path=gymos,pg_catalog;
 do $$ declare a uuid; g uuid; begin
 select id into a from auth.users where email='${email}';
 select tenant_id into g from owner_signups where profile_id=a and slug='${slug}';
 delete from owner_signups where profile_id=a;
 delete from audit_logs where tenant_id=g;
 delete from branch_grants where tenant_id=g;
 delete from tenant_users where tenant_id=g;
 delete from saas_subscriptions where tenant_id=g;
 delete from tenant_domains where tenant_id=g;
 delete from tenant_settings where tenant_id=g;
 delete from branches where tenant_id=g;
 delete from tenants where id=g;
 delete from profiles where id=a;
 delete from auth.users where id=a;
 end $$;commit;`);
}
