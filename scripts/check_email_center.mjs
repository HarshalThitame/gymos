import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import process from "node:process";
import console from "node:console";
const [, , host, port] = process.argv;
if (!/^[a-z0-9-]+\.localhost$/.test(host) || !/^\d{4,5}$/.test(port))
  throw Error("Local fixtures only");
const browser = await chromium.launch();
try {
  for (const [audience, path] of Object.entries({
    owner: "/desk/email", platform: "/admin", member: "/me/preferences",
  })) {
    const context = await browser.newContext({viewport:{width:320,height:850}});
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const button = name => page.getByRole("button",{name,exact:true});
    const account = "long-owner-address-at-the-gym@example.invalid";
    const fixture = {
      enabled:false, blocked:false, account, reply:null, session:"fixture",
      capacity:{status:"low",day_used:8,daily_cap:10,month_used:9,monthly_cap:20,expires_at:null},
      incident:true,checked:null,
      queued:11, due:3, sending:1, stale:0, uncertain:2, usage:60, delivered:55, failed:5,
      completed:null, started:null, expired:false, outcomes:{delivered:55,bounced:5},
      history:[{kind:"membership_cancelled",created_at:new Date().toISOString(),status:"delivered",attempt:1}],
    };
    await page.route("**/api/access", route => {
      const req = route.request(), body = req.postDataJSON();
      if (body.action === "session" && audience === "platform") return route.fulfill({json:{state:"platform"}});
      if (["dashboard","operations"].includes(body.action) && audience === "platform") return route.fulfill({status:503});
      if (body.action === "session" && audience === "owner")
        return route.fulfill({json:{state:"gym",grants:[{id:"9cedcddb-4ef9-4f47-89b3-05444f51ebf9",code:"Main",
          role:"owner",directory:true,reports:true,website:true,leads:true}]}});
      if (body.action === "portal") return route.fulfill({json:{expires:Date.now()/1000+300}});
      if (body.action === "preferences") return route.fulfill({json:{enabled:false,consented:false,session:"fixture"}});
      if (body.action !== "emailCenter") return route.fulfill({status:403});
      expect(body.audience).toBe(audience);
      const { op, enabled } = body.command;
      if (op !== "read") expect(req.headers()["x-member-session"]).toBe("fixture");
      if (op === "consent") fixture.enabled=enabled;
      if (op === "reply") fixture.reply=enabled ? account : null;
      return route.fulfill({json:fixture});
    });
    await page.goto("http://"+(audience==="platform"?"admin.localhost":host)+":"+port+path);
    if (audience==="platform") { await button("Open navigation").click(); await button("Email").click(); }
    if (audience!=="member") await expect(page.getByText("Queue health")).toBeVisible();
    if (audience==="platform") await expect(page.getByText(/At least 80% reserved/)).toBeVisible();
    if (audience!=="platform") {
      const label = audience==="member" ? "payment reminders" : "trial reminders";
      await button("Allow "+label).click();
      await button("Unsubscribe from "+label).click();
      await expect(button("Allow "+label)).toBeVisible();
    }
    if (audience==="owner") {
      await button("Use "+account).click();
      await button("Remove Reply-To").click();
      await expect(button("Use "+account)).toBeVisible();
    }
    for (const theme of ["light","dark"]) {
      if (audience==="owner") await button(theme==="dark"?"Dark":"Light").click();
      else if (theme==="dark") await button(audience==="member"?"Dark":"Dark mode").click();
      for (const width of [320,390,1024]) {
        await page.setViewportSize({width,height:850});
        await page.evaluate(async () => {
          await new Promise(resolve => globalThis.requestAnimationFrame(resolve));
          await Promise.allSettled(globalThis.document.getAnimations().filter(a => a instanceof globalThis.CSSTransition).map(a => a.finished));
        });
        expect(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth)).toBe(width);
        const result = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
        expect(result.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
        console.log(audience,theme,width);
      }
    }
    await context.close();
  }
} finally { await browser.close(); }
