import { chromium, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
import sharp from "sharp";
import AxeBuilder from "@axe-core/playwright";
const journey = process.argv[3] === "--go8";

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
  const page = await (await browser.newContext({ viewport: { width: 360, height: 820 } })).newPage();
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
  async function readOtp(previous) {
  let message;
  for (let i = 0; i < 20 && !message; i++) {
    const box = await (
      await globalThis.fetch("http://127.0.0.1:55324/api/v1/messages")
    ).json();
    message = box.messages.find((m) => m.ID !== previous && m.To.some((a) => a.Address === email));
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
  return {otp,id:message.ID};
  }
  let confirmation = await readOtp();
  if (journey) {
    sql(`update auth.users set confirmation_sent_at=now()-interval '2 hours' where email='${email}' and email_confirmed_at is null`);
    await input("Email code", confirmation.otp);
    await click("Verify email");
    await expect(page.locator("main").getByRole("alert")).toContainText("invalid or expired");
    await page.reload();
    await page.getByText("Continue email verification").click();
    await input("Registered email",email);
    await click("Enter existing code");
    await click("Resend email");
    await expect(page.getByText("Check your inbox for a new code.")).toBeVisible();
    confirmation=await readOtp(confirmation.id);
  }
  await input("Email code", confirmation.otp);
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
    if (process.argv.includes("--reset")) {
      const post = data => page.request.post(root+"/api/access",{headers:{Origin:root},data});
      const request = {action:"recover",email};
      const unknown = await post({...request,email:"unknown-"+email});
      const known = await post(request);
      expect(known.status()).toBe(200);
      expect(unknown.status()).toBe(known.status());
      expect(await unknown.json()).toEqual(await known.json());
      const first = await readOtp(confirmation.id);
      sql(`update auth.users set recovery_sent_at=now()-interval '2 hours' where email='${email}'`);
      const reset = {action:"resetPassword",email,password:randomBytes(20).toString("hex")};
      expect((await post({...reset,code:first.otp})).ok()).toBe(false);
      await page.waitForTimeout(1200);
      expect((await post(request)).ok()).toBe(true);
      const latest = await readOtp(first.id);
      expect((await post({...reset,code:latest.otp})).status()).toBe(200);
      expect((await post({action:"login",email,password:reset.password})).ok()).toBe(true);
      await post(request);
      expect((await post(request)).status()).toBe(429);
      console.log("Identical recovery acknowledgement, expired OTP denied, reset without enrolled MFA and request quota passed");
    }
  } else {
    await input("Email address", email);
    await input("Password", password);
    await click("Sign in");
    await click("Set up authenticator");
    const secret = await page.locator("code").innerText();
    const totp = (key = secret) => execFileSync(
      "python3",
      [
        "-c",
        `import sys,base64,hmac,time,struct
s=sys.stdin.read()
d=hmac.digest(base64.b32decode(s+"="*(-len(s)%8)),struct.pack(">Q",int(time.time())//30),"sha1")
i=d[-1]&15
print("%06d"%((int.from_bytes(d[i:i+4],"big")&0x7fffffff)%1000000))`,
      ],
      { input: key, encoding: "utf8" },
    ).trim();
    await input("6-digit code", totp());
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
    if (journey) {
      for(const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:850});
        for (const theme of ["dark","light"]) {
          expect(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth)).toBe(width);
          const audit=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
          for (const v of audit.violations) console.log(width,theme,v.id,v.nodes.map(n=>n.failureSummary));
          expect(audit.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
          if (process.env.GO8_SHOTS && [390,1440].includes(width))
            await page.screenshot({path:process.env.GO8_SHOTS+"/setup-"+width+"-"+theme+".png",fullPage:true});
          await click(theme==="dark"?"Light":"Dark");
        }
      }
      await page.setViewportSize({width:360,height:820});
    }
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
    if (journey) {
      await input("Email address",email);
      await input("Password",password);
      await click("Sign in");
      await page.getByLabel("6-digit code").waitFor();
      await page.waitForTimeout(31000-Date.now()%30000);
      await input("6-digit code",totp());
      await click("Verify");
      await page.getByText("Open members",{exact:true}).click();
      await click("Add member");
      await input("Member number","G801");
      await input("Full name","Sample Member");
      await input("Phone number","9876543210");
      await page.getByRole("checkbox").check();
      await click("Save member");
      await expect(page.getByText("Sample Member")).toBeVisible();
      await page.getByRole("link",{name:"Memberships",exact:true}).click();
      await input("Plan code","BASE");
      await input("Duration","1");
      await input("Price (₹)","999.50");
      await click("Create plan");
      await expect(page.getByText(/BASE · v1/)).toBeVisible();
      await input("Member number","G801");
      await click("Find member");
      await click("Request membership");
      await expect(page.getByText("pending",{exact:true})).toBeVisible();
      await page.getByRole("link",{name:"Finance",exact:true}).click();
      await page.locator("#finance-number").fill("G801");
      await click("Find account");
      await expect(page.locator("#desk-content")).toContainText("Pending membership · Starts");
      await click("Issue invoice");
      await page.getByText("Record payment",{exact:true}).click();
      const payment=page.locator("form").filter({has:page.getByRole("button",{name:"Post receipt",exact:true})});
      await payment.getByLabel("Method").selectOption("cash");
      await payment.getByLabel("Amount (₹)").fill("999.50");
      await payment.getByLabel("Unique payment reference").fill("GO8-CASH");
      await payment.getByRole("checkbox").check();
      await click("Post receipt");
      await expect(page.getByText("active",{exact:true})).toBeVisible();
      await expect(page.getByText("Balance ₹0.00")).toBeVisible();
      expect(sql(`select count(*) from gymos.memberships m join gymos.tenants t on t.id=m.tenant_id where t.slug='${slug}' and m.state='paid'`)).toBe("1");
      console.log("Expired OTP, resend, gym sign-in and first manually paid membership passed");
      const gymLogin = new URL("/login",page.url()).href;
      await page.goto(gymLogin);
      await click("Add authenticator");
      const backup=await page.locator("code").innerText();
      const backupId=await page.locator("select[name=factor]").inputValue();
      await input("6-digit code",totp(backup));
      await click("Verify");
      await page.getByText("Open members",{exact:true}).waitFor();
      await click("Sign out");
      await input("Email address",email);
      await input("Password",password);
      await click("Sign in");
      const devices=page.locator("select[name=factor]");
      await expect(devices.locator("option")).toHaveCount(2);
      await devices.selectOption(backupId);
      await page.waitForTimeout(31000-Date.now()%30000);
      await input("6-digit code",totp(backup));
      await click("Verify");
      await page.getByText("Open members",{exact:true}).waitFor();
      sql(`update gymos.saas_subscriptions set status='expired' where tenant_id=(select id from gymos.tenants where slug='${slug}')`);
      await page.goto(root+"/login");
      await click("Resume existing session");
      await expect(page.getByRole("heading",{name:"Access restricted"})).toBeVisible();
      await click("Sign in at " + slug + ".localhost");
      await page.waitForURL(gymLogin);
      // A Strict session cookie may be absent on the first cross-site navigation.
      const resume = page.getByRole("button", {name:"Resume existing session"});
      const manage = page.getByRole("link", {name:"Manage subscription"});
      await expect(resume.or(manage)).toBeVisible({timeout:12000});
      if (await resume.isVisible()) {
        await resume.click();
        console.log("Cross-host manual resume used");
      }
      await manage.click();
      await expect(page.getByText(/Growth · restricted/i)).toBeVisible();
      console.log("Backup authenticator and expired owner handoff passed");
    }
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
 delete from email_attempts where job in (select id from email_outbox where tenant_id=g);
 delete from email_outbox where tenant_id=g;
 delete from finance_commands where tenant_id=g;
 delete from payment_allocations where tenant_id=g;
 delete from payments where tenant_id=g;
 delete from invoice_items where tenant_id=g;
 delete from invoices where tenant_id=g;
 delete from membership_history where tenant_id=g;
 delete from memberships where tenant_id=g;
 delete from membership_plans where tenant_id=g;
 delete from member_previews where tenant_id=g;
 delete from members where tenant_id=g;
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
