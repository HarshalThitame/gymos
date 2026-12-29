/* global document, sessionStorage, BroadcastChannel, fetch */
import { Buffer } from "node:buffer";
import { URL } from "node:url";
import { chromium, expect as baseExpect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import console from "node:console";
import process from "node:process";

const expect = baseExpect.configure({timeout: 20000});
const [port, host, token, a, b, stage] = JSON.parse(readFileSync(0, "utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port) || !token)
  throw Error("Requires disposable local owner");
const url = "http://" + host + ":" + port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  await context.addCookies([{ url, name: "gymos", value: token, httpOnly: true, sameSite: "Strict" }]);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const goto = view => page.goto(url + "/desk/" + view);
  const link = name => page.getByRole("link", { name, exact: true });
  const button = name => page.getByRole("button", { name, exact: true });
  const branch = page.getByLabel("Branch", { exact: true });
  const requests = [];
  page.on("request", r => {
    if (r.url().endsWith("/api/access")) requests.push(r.postDataJSON());
  });
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    const result = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
    expect(result.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
  };
  async function verifyContact() {
    await goto("leads");
    await page.getByText("Record activity", {exact:true}).click();
    await page.locator(".lead-inbox article select").first().selectOption("contacted");
    await page.getByLabel("Contact note").fill("Trial requested");
    const day = new Date(Date.now()+172800000).toISOString().slice(0,10);
    await page.getByLabel("Next follow-up (IST)").fill(day+"T09:00");
    await button("Save activity").click();
    await expect(page.getByText("Activity saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Follow up by/)).toBeVisible();
    await expect(page.getByText("Book trial",{exact:true})).toBeVisible();
    return day;
  }
  if (stage === "receptionBasic") {
    await goto("overview");
    await expect(page.locator(".front-follow")).toContainText("Unavailable");
    await expect(link("Reports")).toHaveCount(0);
  } else if (stage === "reception") {
    await goto("front-desk");
    await expect(page.locator(".front-follow")).toContainText("1");
    await expect(link("Reports")).toHaveCount(0);
    await button("Next renewals").click();
    await expect(page.locator(".front-row")).toHaveCount(1);
    await button("Previous").click();
    await expect(page.locator(".front-row")).toHaveCount(20);
    const find = async query => {
      await page.locator("#lookup").fill(query);
      await button("Search").click();
    };
    await find("Asha");
    await page.getByRole("button",{name:/Asha Patil/}).click();
    await expect(button("Check in")).toBeDisabled();
    await branch.selectOption(b);
    await expect(page.locator(".front-detail")).toHaveCount(0);
    await expect(page.getByText(/No renewals due/)).toBeVisible();
    await find("A101");
    await expect(page.getByText(/No active members/)).toBeVisible();
    await branch.selectOption(a);
    await find("Q101");
    await page.getByRole("button",{name:/Test Member .*Q101/}).press("Enter");
    await expect(page.getByRole("heading",{name:"Member · Q101"})).toBeFocused();
    await button("Check eligibility").click();
    await expect(page.getByText(/Snapshot for/)).toBeVisible();
    await expect(page.locator("#reason")).toHaveCount(0);
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:850});
      for (const theme of ["light","dark"]) {
        await page.evaluate(()=>Promise.allSettled(document.getAnimations().map(a=>a.finished)));
        await check();
        if(process.env.GO1_SHOTS && width!==320)
          await page.screenshot({path:process.env.GO1_SHOTS+"/"+width+"-"+theme+".png",fullPage:true});
        await button(theme==="light"?"Dark":"Light").click();
      }
    }
    await button("Check in").click();
    await expect(button("Check out Q101")).toBeVisible();
    await button("Check eligibility").click();
    await expect(page.getByText(/Snapshot for/)).toBeVisible();
    await expect(button("Check in")).toBeDisabled();
    await button("Check out Q101").click();
    await expect(page.getByText(/Checked out · Q101/)).toBeVisible();
    await page.locator(".front-columns .front-row").first().click();
    await expect(button("Request renewal")).toBeVisible();
    await check();
    await button("Request renewal").click();
    await expect(page.getByText("Saved successfully.")).toBeVisible();
    await button("Billing").click();
    await expect(button("Issue invoice")).toBeVisible();
    await check();
    await button("Issue invoice").click();
    await page.getByText("Record payment",{exact:true}).click();
    await page.locator('input[name=amount]').fill("500");
    await page.locator('input[name=reference]').fill("RU2");
    await page.getByRole("checkbox").check();
    await page.route("**/api/access",async route=>{
      if(route.request().postDataJSON().command?.op!=="receive") return route.continue();
      const result=await route.fetch();
      expect(result.ok()).toBe(true);
      await route.abort();
      await page.unroute("**/api/access");
    });
    await button("Post receipt").click();
    await expect(button("Retry request")).toBeVisible();
    expect(requests.filter(r=>r.command?.op==="receive")).toHaveLength(1);
    await button("Retry request").click();
    await expect(page.getByText(/Receipt #.*posted/)).toBeVisible();
    await expect(page.getByText(/Branch totals/)).toHaveCount(0);
    expect(requests.some(r=>r.action==="reports")).toBe(false);
    await goto("reports");
    await expect(page.getByText("Access restricted")).toBeVisible();
    const day = await verifyContact();
    await page.getByText("Book trial",{exact:true}).click();
    await page.getByLabel("Trial time (IST)").fill(day+"T10:30");
    await button("Confirm trial").click();
    await page.getByText("Convert to member").click();
    await page.getByLabel("Member number",{exact:true}).fill("R201");
    await page.getByLabel("Full name",{exact:true}).fill("Trial Visitor");
    await page.locator("[name=adult]").check();
    await button("Register member").click();
    await expect(page.getByText("Registered in Members")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Registered in Members")).toBeVisible();
  } else if (stage === "manager") {
    const field = label => page.getByLabel(label,{exact:true});
    await goto("overview");
    await expect(page.locator(".manager-today")).toBeVisible();
    await branch.selectOption(a);
    await expect(page.locator(".renewal")).toHaveCount(5);
    await expect(page.locator(".manager-summary")).toContainText("149.75");
    await expect(page.locator(".manager-summary")).toContainText("150.25");
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      for (const theme of ["dark","light"]) {
        await check();
        if(process.env.RU1_SHOTS && width!==320)
          await page.screenshot({path:process.env.RU1_SHOTS+"/"+width+"-"+theme+".png",fullPage:true});
        await button(theme==="dark"?"Light":"Dark").click();
      }
    }
    await button("Show all 20 on this page").click();
    await expect(page.locator(".renewal")).toHaveCount(20);
    await page.locator(".renewal").first().click();
    await expect(page.getByRole("dialog")).toContainText("Test Member");
    await page.keyboard.press("Escape");
    await button("Next page").click();
    await expect(page.locator(".renewal")).toHaveCount(1);
    await button("Previous page").click();
    await expect(page.locator(".renewal")).toHaveCount(5);
    await branch.selectOption(b);
    await expect(page.getByText("No open renewals on this page.")).toBeVisible();
    await expect(page.locator(".renewal")).toHaveCount(0);
    await branch.selectOption(a);
    await link("Staff & hours").click();
    await expect(page.getByText("Invite staff")).toHaveCount(0);
    await field("Monday").check();
    await field("Monday opens").fill("06:15");
    await field("Monday closes").fill("21:30");
    await button("Save hours").click();
    await expect(page.getByText("Working hours saved.")).toBeVisible();
    await field("Member number").fill("A101");
    await button("Check assignment").click();
    await page.getByRole("combobox",{name:"Branch trainer",exact:true}).selectOption({index:1});
    await field("Start date").fill(new Date(Date.now()+86400000*2).toISOString().slice(0,10));
    await field("End date (exclusive)").fill(new Date(Date.now()+86400000*32).toISOString().slice(0,10));
    await button("Assign trainer").click();
    await expect(button("End assignment")).toBeVisible();
    await check();
    await goto("members");
    await expect(page.getByText("Asha Patil",{exact:true}).first()).toBeVisible();
    await expect(button("Download branch members")).toHaveCount(0);
    await goto("memberships");
    await expect(page.getByText(/1 branch plans/)).toBeVisible();
    await expect(button("Create plan")).toHaveCount(0);
    await field("Member number").fill("A101");
    await button("Find member").click();
    await expect(page.getByText(/Asha Patil/).first()).toBeVisible();
    await goto("attendance");
    await field("Member number").fill("A101");
    await button("Check eligibility").click();
    await expect(page.locator(".gc-validity")).toBeVisible();
    await goto("finance");
    await expect(field("Ledger month")).toBeVisible();
    await expect(page.getByText("New expense")).toHaveCount(0);
    await goto("reports");
    await expect(page.getByText("Branch performance")).toBeVisible();
    await goto("website");
    await expect(page.getByText(/Ask an owner to publish/)).toBeVisible();
    for(const [name,value] of Object.entries({"Headline":"Manager draft","Site description":"Studio tour","Address":"Baner Road","Public phone":"9000000001","Opening hours":"Daily","Plans and prices":"Annual"}))
      await field(name).fill(value);
    await button("Save draft").click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await page.reload();
    await expect(field("Headline")).toHaveValue("Manager draft");
    await expect(button("Publish saved draft")).toHaveCount(0);
    await verifyContact();
    for(const view of ["settings","subscription","support","email"]){
      await goto(view);
      await expect(page.getByText("Access restricted")).toBeVisible();
    }
    expect(requests.filter(r=>r.action==="dashboard").every(r=>r.view==="manager")).toBe(true);
  } else if (stage === "sharedName") {
    await goto("settings");
    await expect(button("Save settings")).toBeEnabled();
    const other = await context.newPage();
    await other.goto(url+"/desk/settings");
    await other.getByLabel("Branch",{exact:true}).selectOption(b);
    await expect(other.getByLabel("Gym display name")).toHaveValue("GymCrest Studio");
    await page.getByLabel("Gym display name").fill("Updated Studio");
    await page.getByLabel("Branch address").fill("Address changed in A");
    await button("Save settings").click();
    await expect(page.getByText("Gym settings saved.")).toBeVisible();
    await other.getByLabel("Branch address").fill("Address changed in B");
    const result = other.waitForResponse(r => r.url().endsWith("/api/access") && r.request().postDataJSON().command?.op==="save");
    await other.getByRole("button",{name:"Save settings"}).click();
    expect((await result).status()).toBe(409);
    await expect(other.locator("main [role=alert]")).toContainText("record changed");
    await other.reload();
    await expect(other.getByLabel("Gym display name")).toHaveValue("Updated Studio");
    await other.close();
  } else if (stage.startsWith("performance-")) {
    const size = stage.split("-")[1];
    console.log("Synthetic branch members", size);
    page.on("response", response => {
      if (response.url().endsWith("/api/access") && !response.ok())
        console.log("Access failure",response.request().postDataJSON().action,response.status());
    });
    const views = [
      ["overview", page.locator(".ot-cards strong").first()],
      ["members", page.locator(".member-open").first()],
      ["reports", page.getByRole("heading", {name:"Daily trend"})],
    ];
    for (const [view, ready] of views) {
      for (const width of [390,1440]) {
        await page.setViewportSize({width,height:850});
        const timings = [];
        for (let sample=0; sample<5; sample++) {
          const start = Date.now();
          const response = await goto(view);
          expect(response.status()).toBe(200);
          await ready.waitFor({state:"visible"});
          timings.push(Date.now()-start);
        }
        console.log(view,width,"navigation to visible ms",timings.join(","));
        if (view==="members") await expect(page.getByText(size+" matching",{exact:true})).toBeVisible();
      }
    }
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:850});
      for (const next of ["Light","Dark"]) {
        await check();
        await button(next).click();
        await page.waitForTimeout(400);
      }
    }
    await context.clearCookies();
    await page.goto(url+"/login");
    await expect(page.locator('input[type=password]')).toBeVisible();
    await expect(button("Forgot password?")).toBeVisible();
    console.log("Reports responsive & axe passed, gym login offers password recovery");
  } else if (stage === "mixed") {
    await goto("overview");
    await expect(button("Refresh")).toBeVisible({timeout:20000});
    await expect(branch.locator("option")).toHaveCount(2);
    await expect(branch).toHaveValue(a);
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({width,height:850});
      for (const theme of ["dark","light"]) {
        await check();
        if (process.env.GO1_SHOTS && [390,1440].includes(width))
          await page.screenshot({path: process.env.GO1_SHOTS + "/" + width + "-" + theme + ".png", fullPage:true});
        await button(theme === "dark" ? "Light" : "Dark").click();
      }
    }
    await button("More").click();
    for (const label of ["Settings","Staff","Subscription","Email","Support","Account"])
      await expect(link(label)).toBeVisible();
    await check();
    await page.keyboard.press("Escape");
    await expect(button("More")).toBeFocused();
    await link("Members").click();
    await expect(page.getByText("Asha Patil")).toBeVisible();
    await expect(page.getByText("Rohit Shah")).toHaveCount(0);
    await branch.selectOption(b);
    await expect(page.getByText("Rohit Shah")).toBeVisible();
    await expect(page.getByText("Asha Patil")).toHaveCount(0);
    await expect(link("Reports")).toHaveCount(0);
    await button("More").click();
    for (const label of ["Staff","Settings","Support","Email","Subscription"])
      await expect(link(label)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await link("Finance").click();
    await expect(branch).toHaveValue(b);
    await page.reload();
    await expect(branch).toHaveValue(b);
    requests.length = 0;
    await goto("settings");
    await expect(page.getByText("Access restricted")).toBeVisible();
    expect(requests.some(r=>r.action==="deskAdmin")).toBe(false);
    await branch.selectOption(a);
    await expect(button("Save settings")).toBeVisible();
    await page.route("**/api/access", route=>route.fulfill({status:503}), {times:1});
    await page.reload();
    await expect(button("Retry")).toBeVisible();
    await expect(page.getByText("Access restricted")).toHaveCount(0);
    await button("Retry").click();
    await expect(button("Save settings")).toBeVisible();
    await page.route("**/api/access", route=>route.fulfill({status:401}), {times:1});
    await page.evaluate(()=>{const c=new BroadcastChannel("gymos-session");c.postMessage("changed");c.close()});
    await expect(page.getByText("Access restricted")).toBeVisible();
    await expect(button("Save settings")).toHaveCount(0);
  } else if (stage === "today" || stage === "noCRM") {
    await goto("overview");
    await expect(page.locator(".ot-cards strong")).toHaveText(["-₹50.25","1","1","22"],{timeout:20000});
    await expect(page.locator(".ot-attention strong")).toHaveText(["22","₹150.25",stage==="today"?"1":"Unavailable"]);
    await expect(page.locator(".ot-trend > strong")).toHaveText("₹149.75");
    if (stage==="noCRM") {
      await expect(link("Lead follow-ups due")).toHaveCount(0);
    } else {
      for(const width of [1440,1024,768,390,320]){
        await page.setViewportSize({width,height:850});
        for(const theme of ["dark","light"]){
          await check();
          await expect(page.locator(".ot-cards article:first-child strong")).toHaveCSS("color","rgb(16, 22, 8)");
          expect(await page.locator(".ot-plot b").last().evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThan(0);
          if(process.env.GO2_SHOTS && [390,1440].includes(width))
            await page.screenshot({path:process.env.GO2_SHOTS+"/"+width+"-"+theme+".png",fullPage:true});
          await button(theme==="dark"?"Light":"Dark").click();
        }
      }
      await page.route("**/api/access",route=>route.fulfill({status:503}),{times:1});
      await button("Refresh").click();
      await expect(button("Retry")).toBeVisible();
      await expect(page.locator(".ot-cards")).toHaveCount(0);
      await button("Retry").click();
      const queue=page.locator("#renewals .ot-item strong");
      await link("Review renewals").click();
      await expect(queue).toHaveCount(20);
      const first=await queue.allTextContents();
      await button("Next page").click();
      await expect(queue).toHaveCount(1);
      await expect(page.locator("#renewals")).toBeFocused();
      expect([...first,...await queue.allTextContents()].sort()).toEqual(Array.from({length:21},(_,i)=>"Q"+(101+i)));
      await button("Previous page").click();
      await expect(queue).toHaveText(first);
      await button("Previous 7 days").click();
      await expect(page.locator(".ot-trend > strong")).toHaveText("₹200");
      await expect(page.locator(".ot-cards strong")).toHaveText(["-₹50.25","1","1","22"],{timeout:20000});
      const params=new URL(await link("View full reports").evaluate(el=>el.href)).searchParams;
      await link("View full reports").click();
      await expect(page.getByLabel("From",{exact:true})).toHaveValue(params.get("from"));
      await expect(page.getByLabel("Through",{exact:true})).toHaveValue(params.get("to"));
      await goto("overview");
      await link("Lead follow-ups due").click();
      await expect(page.locator(".lead-inbox select").first()).toHaveValue("due");
    }
  } else if (stage === "directory") {
    await goto("members");
    const members=page.locator(".member-open");
    await expect(page.getByText("52 matching")).toBeVisible();
    await page.getByLabel("Sort by",{exact:true}).selectOption("name");
    await expect(members.first()).toContainText("D101");
    await button("Next").click();
    await expect(members.first()).toContainText("D126");
    await expect(page.locator(".directory-head")).toBeFocused();
    await button("Next").click();
    await expect(members).toHaveCount(2);
    await button("Previous").click();
    await expect(members.first()).toContainText("D126");
    await expect(page.locator(".directory-head")).toBeFocused();
    await page.getByLabel("Filter members").selectOption("dues");
    await expect(members).toHaveCount(1);
    await expect(members.first()).toContainText("A101");
    await expect(page.getByText("+919000000001")).toHaveCount(0);
    const waiting=page.waitForEvent("download");
    await button("Export results").click();
    const csv=readFileSync(await (await waiting).path(),"utf8");
    expect(csv).toContain("A101");
    expect(csv).not.toMatch(/D101|Q101|B101|15025/);
    await button("Reset").click();
    await expect(page.getByText("52 matching")).toBeVisible();
    for(const width of [1440,768,390,320]){
      await page.setViewportSize({width,height:850});
      for(const theme of ["dark","light"]){
        await check();
        if(process.env.GO3_SHOTS && [390,1440].includes(width))
          await page.screenshot({path:process.env.GO3_SHOTS+"/"+width+"-"+theme+".png"});
        await members.first().click();
        const detail=page.getByRole("dialog",{name:"Member details"});
        await expect(detail).toContainText("₹150.25");
        await expect(detail).toContainText("+919000000001");
        await check();
        if(process.env.GO3_SHOTS && width===390)
          await page.screenshot({path:process.env.GO3_SHOTS+"/detail-"+theme+".png"});
        await page.keyboard.press("Escape");
        await expect(members.first()).toBeFocused();
        await button(theme==="dark"?"Light":"Dark").click();
      }
    }
    await goto("overview");
    await link("Outstanding dues").click();
    await expect(page.getByLabel("Status",{exact:true})).toHaveValue("all");
    await expect(members).toHaveCount(1);
    await expect(members.first()).toContainText("A101");
    await button("Reset").click();
    await expect(page.getByText("52 matching")).toBeVisible();
    await button("Import").click();
    const csvBody="member_no,name,phone,status\nNEW1,Test Person,9100000008,active\n";
    await page.getByLabel("Choose a file").setInputFiles({
      name:"new.csv",mimeType:"text/csv",buffer:Buffer.from(csvBody)
    });
    await button("Preview file").click();
    await page.getByText(/I confirm all/).click();
    const replaced=await page.evaluate(async ([id,file])=>(await fetch("/api/access",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"members",branch:id,command:{op:"preview",format:"csv",file}})
    })).status,[a,Buffer.from(csvBody.replace("NEW1","NEW2")).toString("base64")]);
    expect(replaced).toBe(200);
    await button("Confirm import").click();
    await expect(page.getByText(/preview changed/)).toBeVisible();
    await button("Preview file").click();
    await page.getByText(/I confirm all/).click();
    await button("Confirm import").click();
    await expect(page.getByText("53 matching")).toBeVisible();
    await branch.selectOption(b);
    await expect(page.getByText("Rohit Shah")).toBeVisible();
    await expect(members).toHaveCount(0);
    await expect(button("Export results")).toHaveCount(0);
    const denied=await page.evaluate(async id=>(await fetch("/api/access",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"members",branch:id,command:{op:"list",query:"",status:"active",owner:{filter:"all",sort:"dues"}}})
    })).status,b);
    expect(denied).toBe(403);
  } else if (stage === "renewal") {
    const number = page.locator("#number");
    await goto("memberships");
    await number.fill("D130");
    await button("Find member").click();
    await expect(page.locator(".gc-validity")).toContainText("expired");
    await button("Request renewal").click();
    await expect(page.locator("article strong").filter({hasText:"pending"})).toBeVisible();
    await goto("finance");
    await page.locator("#finance-number").fill("D130");
    await button("Find account").click();
    await button("Issue invoice").click();
    await expect(page.getByText("Balance ₹500.00")).toBeVisible();
    await page.getByText("Record payment", {exact:true}).click();
    const form = page.locator("form").filter({has:button("Post receipt")});
    await form.getByLabel("Method").selectOption("cash");
    await form.getByLabel("Amount (₹)").fill("500");
    await form.getByLabel("Unique payment reference").fill("RENEW-D130");
    await form.getByRole("checkbox").check();
    await button("Post receipt").click();
    await expect(page.getByText("Balance ₹0.00")).toBeVisible();
    await goto("attendance");
    await number.fill("D130");
    await button("Check eligibility").click();
    await expect(page.locator(".gc-validity")).toContainText("Eligible");
    await button("Check in").click();
    await button("Check out D130").click();
    await expect(page.getByText("Checked out · D130")).toBeVisible();
  } else if (stage === "operations") {
    const number = page.locator("#number");
    const find = async id => {
      await number.fill(id);
      await button("Find member").click();
      await expect(page.locator("h2").filter({hasText:id})).toBeVisible();
    };
    const layouts = async view => {
      for (const width of [1440,768,390,320]) {
        await page.setViewportSize({width,height:850});
        for (const theme of ["dark","light"]) {
          await check();
          if (process.env.GO4_SHOTS && [390,1440].includes(width))
            await page.screenshot({path:process.env.GO4_SHOTS+"/"+view+"-"+width+"-"+theme+".png",fullPage:true});
          await button(theme==="dark"?"Light":"Dark").click();
        }
      }
    };
    await goto("memberships");
    await page.locator("#code").fill("MONTH");
    await page.locator("#duration").fill("1");
    await page.locator("#price").fill("999.25");
    await button("Create plan").click();
    await expect(page.locator(".gc-plans")).toContainText("₹999.25");
    await find("D101");
    await button("Request membership").click();
    await expect(page.locator(".gc-validity")).toContainText("pending");
    const change = async (op,status) => {
      const article=page.locator("article").filter({has:page.locator("option[value="+op+"]")}).first();
      await article.locator("summary").click();
      await article.locator("select").selectOption(op);
      await article.locator("[name=reason]").fill("Member request");
      await button("Apply change").click();
      await expect(page.locator(".gc-validity")).toContainText(status);
    };
    await change("cancel","cancelled");
    await number.fill("Q101");
    await expect(page.locator(".gc-validity")).toHaveCount(0);
    await find("Q101");
    await layouts("membership");
    await change("freeze","frozen");
    await change("resume","Eligible");
    await button("Request renewal").click();
    await expect(page.locator("article strong").filter({hasText:"pending"})).toBeVisible();
    await expect(page.locator(".gc-validity")).toContainText("Eligible");
    await goto("attendance");
    await number.fill("D130");
    await button("Check eligibility").click();
    await expect(page.locator(".gc-validity")).toContainText("expired");
    await button("Check in").click();
    await expect(page.locator("main [role=alert]")).toContainText("ineligible");
    await page.locator("#reason").fill("Do not carry to another member");
    await number.fill("Q101");
    await expect(page.locator("#reason")).toHaveValue("");
    await number.fill("D130");
    await page.locator("#reason").fill("Owner approval");
    await button("Check in").click();
    await button("Check out D130").click();
    await expect(page.getByText("Checked out · D130")).toBeVisible();
    await number.fill("Q101");
    await button("Find visits").click();
    await expect(page.getByText("Visits · Q101")).toBeVisible();
    expect(requests.filter(r=>r.command?.op==="manual")).toHaveLength(2);
    await button("Check eligibility").click();
    await expect(page.locator(".gc-validity")).toContainText("Eligible");
    await button("Check in").click();
    await expect(button("Check out Q101")).toBeVisible();
    await layouts("visits");
    await expect(button("Check out Q101")).toBeVisible();
    // The standalone owner desk resets its entry form after a successful check-in.
    await expect(number).toHaveValue("");
    await number.fill("Q101");
    await button("Check eligibility").click();
    await expect(page.getByText(/Snapshot for/)).toBeVisible();
    const duplicate = page.waitForResponse(r => r.url().endsWith("/api/access") &&
      r.request().postDataJSON()?.command?.op === "manual");
    await button("Check in").click();
    expect((await duplicate).status()).toBe(409);
    await expect(page.locator("main [role=alert]")).toContainText("already changed");
    await expect(button("Check out Q101")).toHaveCount(1);
    await button("Check out Q101").click();
    await expect(page.getByText("Checked out · Q101")).toBeVisible();
    await button("Start QR display").click();
    await expect(page.getByAltText("Rotating branch check-in QR code")).toBeVisible();
    await check();
    await button("Back to desk").click();
    await button("Revoke display").click();
    await expect(button("Start QR display")).toBeVisible();
  } else if (stage === "credit") {
    await goto("finance");
    await page.locator("#finance-number").fill("A101");
    await button("Find account").click();
    await button("Issue invoice").click();
    await page.getByText("Authorize credit",{exact:true}).click();
    const form = page.locator("form").filter({has:button("Approve credit")});
    const date = form.getByLabel("Due date");
    await date.fill(await date.getAttribute("min"));
    await form.getByLabel("Reason").fill("Approved extension");
    await button("Approve credit").click();
    await expect(page.getByText(/Credit due /)).toBeVisible();
    await expect(page.getByText("Balance ₹100.00")).toBeVisible();
    await check();
  } else if (stage === "finance") {
    await goto("finance");
    const month=page.getByLabel("Ledger month");
    await expect(month).toBeVisible();
    const current=await month.inputValue();
    const [year,m]=current.split("-").map(Number);
    const prev=new Date(Date.UTC(year,m-2,1)).toISOString().slice(0,7);
    await page.locator("#finance-number").fill("A101");
    await button("Find account").click();
    await page.getByText("Split one receipt across invoices").click();
    const split=page.locator("form").filter({has:button("Post split receipt")});
    const shares=split.locator('input[type=number]');
    await shares.nth(0).fill("100");
    await shares.nth(1).fill("200.25");
    await shares.nth(2).fill("300");
    await split.getByLabel("Unique payment reference").fill("SPLIT-5");
    await split.getByRole("checkbox").check();
    await button("Post split receipt").click();
    await expect(split.getByRole("alert")).toContainText("must match");
    await shares.nth(2).fill("300.25");
    // Lose the response after the server commits. Manual retry must replay the same key.
    const receiptKeys=[];
    await page.route("**/api/access",async route=>{
      const req=route.request();
      if(req.postDataJSON()?.command?.op!=="receive") return route.continue();
      receiptKeys.push(req.headers()["idempotency-key"]);
      if(receiptKeys.length!==1) return route.continue();
      const res=await route.fetch();
      expect(res.status()).toBe(200);
      await route.fulfill({status:503,body:""});
    });
    await button("Post split receipt").click();
    await expect(button("Retry request")).toBeVisible();
    await expect(button("Post split receipt")).toBeDisabled();
    await button("Retry request").click();
    await expect(page.getByText("Outstanding ₹699.75")).toBeVisible();
    await expect(page.getByText(/SPLIT-5/)).toHaveCount(2);
    expect(receiptKeys[0]).toBeTruthy();
    expect(receiptKeys).toEqual([receiptKeys[0],receiptKeys[0]]);
    await page.getByText("New expense",{exact:true}).click();
    const cost=page.locator("form").filter({has:button("Record expense")});
    await cost.getByLabel("Category").fill("Maintenance");
    await cost.getByLabel("Incurred on").fill(prev+"-01");
    await cost.getByLabel("Amount (₹)").fill("99.75");
    await cost.getByLabel("Evidence reference").fill("GO5-BILL");
    await cost.getByLabel("Reason").fill("Maintenance work");
    await button("Record expense").click();
    await expect(page.getByText(/GO5-BILL/)).toBeVisible();
    await month.fill(prev);
    await button("Review month").click();
    const period=page.locator(".gc-period");
    await expect(period.locator("dd")).toHaveText([...Array(6).fill("₹0.00"),"₹99.75","₹0.00","₹0.00"]);
    await page.getByText("Close accounting period").click();
    await period.getByRole("checkbox").check();
    await button("Confirm closure").click();
    await expect(page.getByText("Branch closed through "+prev)).toBeVisible();
    await expect(button("Review month")).toBeEnabled();
    await month.fill(prev);
    await button("Review month").click();
    await expect(period.getByRole("status")).toContainText("Closed");
    await page.getByText("Unpaid · record payment date").click();
    const pay=page.locator("form").filter({has:button("Mark as paid")});
    await pay.getByRole("checkbox").check();
    await button("Mark as paid").click();
    await expect(page.getByText(/^Paid on \d/)).toBeVisible();
    await page.getByLabel("Review scope").selectOption({index:1});
    await button("Review month").click();
    await expect(period.locator("dd")).toHaveText(["₹0.00","₹500.00","₹0.00","₹100.00","₹0.00","₹400.00"]);
    await page.getByLabel("Review scope").selectOption("");
    await button("Review month").click();
    await expect(period.locator("dd")).toHaveText(["₹0.00","₹1,000.00","₹0.00","₹300.25","₹0.00","₹699.75","₹0.00","₹99.75","₹200.50"]);
    for(const width of [1440,768,390,320]){
      await page.setViewportSize({width,height:850});
      for(const theme of ["dark","light"]){
        await check();
        if(process.env.GO5_SHOTS && [1440,390].includes(width))
          await page.screenshot({path:process.env.GO5_SHOTS+"/"+width+"-"+theme+".png",fullPage:true});
        await button(theme==="dark"?"Light":"Dark").click();
      }
    }
    await branch.selectOption(b);
    await expect(button("Find account")).toBeVisible();
    await expect(period).toHaveCount(0);
    await expect(page.getByText("New expense")).toHaveCount(0);
  } else if (stage === "administration") {
    const layouts=async view=>{
      for(const width of [1440,768,390,320]){
        await page.setViewportSize({width,height:850});
        for(const theme of ["dark","light"]){
          await check();
          if(process.env.GO6_SHOTS && [1440,390].includes(width))
            await page.screenshot({path:process.env.GO6_SHOTS+"/"+view+"-"+width+"-"+theme+".png",fullPage:true});
          await button(theme==="dark"?"Light":"Dark").click();
        }
      }
    };
    const field=name=>page.getByLabel(name,{exact:true});
    await goto("settings");
    await expect(button("Save settings")).toBeEnabled();
    const stale=await context.newPage();
    await stale.goto(url+"/desk/settings");
    await expect(stale.getByText("Save hours")).toBeEnabled();
    await field("Monday").check();
    await field("Monday opens").fill("06:15");
    await field("Monday closes").fill("05:30");
    await expect(button("Save hours")).toBeDisabled();
    await field("Monday closes").fill("21:30");
    await field("Branch address").fill("Baner Road, Pune");
    await button("Save settings").click();
    await expect(page.getByText("Gym settings saved.")).toBeVisible();
    await expect(field("Monday opens")).toHaveValue("06:15");
    await button("Save hours").click();
    await expect(page.getByText("Working hours saved.")).toBeVisible();
    await stale.getByText("Save hours").click();
    await expect(stale.locator("main [role=alert]")).toContainText("record changed");
    await stale.close();
    await page.reload();
    await expect(field("Monday closes")).toHaveValue("21:30");
    await layouts("settings");
    await goto("staff");
    await field("Email").fill("invite-"+host.split(".")[0]+"@example.org");
    await page.getByRole("combobox",{name:"Branch role",exact:true}).selectOption("trainer");
    await button("Create invitation").click();
    await button("Hide code").click();
    page.on("dialog",dialog=>dialog.accept());
    await button("Cancel invitation").click();
    await expect(page.getByText("Invitation cancelled.")).toBeVisible();
    await expect(page.locator(".gc-person").filter({hasText:"owner"}).getByRole("button")).toHaveCount(0);
    await field("Member number").fill("A101");
    await button("Check assignment").click();
    await expect(page.getByText("A101 · No assignment")).toBeVisible();
    const start=new Date(Date.now()+86400000*2).toISOString().slice(0,10);
    const end=new Date(Date.now()+86400000*32).toISOString().slice(0,10);
    const assign=async title=>{
      await page.getByRole("combobox",{name:"Branch trainer",exact:true}).selectOption({index:1});
      await field("Start date").fill(start);
      await field("End date (exclusive)").fill(end);
      await button(title).click();
      await expect(button("End assignment")).toBeVisible();
    };
    await assign("Assign trainer");
    await layouts("staff");
    await assign("Replace trainer");
    await button("End assignment").click();
    await expect(page.getByText("A101 · No assignment")).toBeVisible();
    await assign("Assign trainer");
    await button("Remove branch role").click();
    await expect(page.getByText("Branch role removed.")).toBeVisible();
    await expect(button("Check assignment")).toHaveCount(0);
    expect(requests.filter(r=>r.action==="fitness").every(r=>["assignment","assign","end"].includes(r.command.op))).toBe(true);
    await branch.selectOption(b);
    await expect(field("Sunday")).toBeVisible();
    await expect(button("Create invitation")).toHaveCount(0);
    await expect(button("Save settings")).toHaveCount(0);
    await field("Sunday").check();
    await field("Sunday opens").fill("08:00");
    await field("Sunday closes").fill("12:00");
    await button("Save hours").click();
    await expect(page.getByText("Working hours saved.")).toBeVisible();
  } else if (stage === "growth") {
    const layouts=async view=>{
      for(const width of [390,1440,768,320]){
        await page.setViewportSize({width,height:850});
        for(const theme of ["dark","light"]){
          await page.evaluate(()=>globalThis.scrollTo(0,0));
          if(process.env.GO7_SHOTS && [1440,390].includes(width))
            await page.screenshot({path:process.env.GO7_SHOTS+"/"+view+"-"+width+"-"+theme+".png",fullPage:true});
          await check();
          await button(theme==="dark"?"Light":"Dark").click();
        }
      }
    };
    await goto("website");
    const field=name=>page.getByLabel(name,{exact:true});
    for(const [name,value] of Object.entries({"Headline":"Open house","Site description":"Visit our studio","Address":"Baner Road","Public phone":"9000000001","Opening hours":"Daily","Plans and prices":"Annual"}))
      await field(name).fill(value);
    await button("Save draft").click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await button("Publish saved draft").click();
    await expect(page.getByText("Website published.")).toBeVisible();
    await field("Headline").fill("Private changes");
    await button("Save draft").click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    const visitor=await browser.newPage();
    await visitor.goto(url);
    await expect(visitor.getByText("Open house")).toBeVisible();
    await expect(visitor.getByText("Private changes")).toHaveCount(0);
    await visitor.locator('[name=phone]').fill("9123456789");
    await visitor.locator('[name=message]').fill("Annual plan");
    await visitor.locator('[name=consent]').check();
    await visitor.getByText("Send enquiry").click();
    await expect(visitor.getByText(/Enquiry sent/)).toBeVisible();
    await visitor.close();
    await layouts("website");
    await page.getByText("Publication history").click();
    await page.getByRole("button",{name:/Restore version/}).first().click();
    await expect(field("Headline")).toHaveValue("Open house");
    await button("Unpublish").click();
    await expect(page.getByText("Website offline.")).toBeVisible();
    await goto("leads");
    await page.getByText("Record activity").click();
    await page.locator(".lead-inbox article select").first().selectOption("contacted");
    await field("Contact note").fill("Requested a tour");
    const day=new Date(Date.now()+172800000).toISOString().slice(0,10);
    await field("Next follow-up (IST)").fill(day+"T09:00");
    await button("Save activity").click();
    await page.getByText("Book trial",{exact:true}).click();
    await field("Trial time (IST)").fill(day+"T10:30");
    await button("Confirm trial").click();
    await page.getByText("Convert to member").click();
    await field("Member number").fill("GO701");
    await field("Full name").fill("Test Visitor");
    await page.locator("[name=adult]").check();
    await layouts("leads");
    await button("Register member").click();
    await expect(page.getByText("Registered in Members")).toBeVisible();
    await goto("email");
    await button("Allow trial reminders").click();
    await expect(button("Unsubscribe from trial reminders")).toBeEnabled();
    await page.reload({waitUntil:"networkidle"});
    await button("Unsubscribe from trial reminders").click();
    await expect(button("Allow trial reminders")).toBeEnabled();
    await page.getByRole("button",{name:/^Use .*@/}).click();
    await button("Remove Reply-To").click();
    await expect(page.getByText("Current mailbox · Off")).toBeVisible();
    await layouts("email");
  } else if (stage === "removed") {
    await page.addInitScript(id=>sessionStorage.setItem("gymcrest.desk.branch",id),b);
    await goto("members");
    await expect(branch).toHaveValue("");
    if (process.env.RU5_SHOTS) await page.screenshot({path:process.env.RU5_SHOTS+"/removed.png"});
    expect(requests.some(r=>r.action==="members")).toBe(false);
    await branch.selectOption(a);
    await expect(page.getByText("Asha Patil")).toBeVisible();
  } else if (stage === "recovery") {
    async function layouts(view) {
      for (const width of [390,1440,768,320]) {
        await page.setViewportSize({width,height:850});
        for (const theme of ["dark","light"]) {
          await page.evaluate(()=>globalThis.scrollTo(0,0));
          if(process.env.GO8_SHOTS && [390,1440].includes(width))
            await page.screenshot({path:process.env.GO8_SHOTS+"/"+view+"-"+width+"-"+theme+".png",fullPage:true});
          await check();
          await button(theme==="dark"?"Light":"Dark").click();
        }
      }
    }
    await page.goto(url+"/login");
    await link("Manage subscription").click();
    await expect(page.getByText(/Growth · restricted/i)).toBeVisible();
    await layouts("subscription");
    const waiting=page.waitForEvent("download");
    await button("Download branch members").click();
    const file=await waiting;
    expect(JSON.parse(readFileSync(await file.path(),"utf8")).members.map(m=>m[0])).toEqual(["A101"]);
    await file.delete();
    await link("Contact support").click();
    await page.getByLabel("Subject",{exact:true}).fill("Review gym access");
    await page.getByLabel("Issue",{exact:true}).fill("Our trial ended.");
    await button("Open ticket").click();
    await page.getByLabel("Reply",{exact:true}).fill("Please confirm next steps.");
    await button("Send reply").click();
    await expect(page.getByText(/Please confirm next steps/)).toBeVisible();
    await layouts("support");
    await page.getByText("Close ticket",{exact:true}).click();
    await button("Confirm closure").click();
    await expect(page.getByText("Ticket closed.")).toBeVisible();
    await expect(button("Send reply")).toHaveCount(0);
    await page.getByText("Data export or account closure").click();
    await page.locator("select[name=subject]").selectOption("Gym data export");
    await page.getByLabel("Scope without personal details").fill("Request a directory export review");
    await button("Submit privacy request").click();
    await expect(page.getByRole("heading",{name:"Gym data export"})).toBeVisible();
    await expect(branch.locator("option")).toHaveCount(1);
    await expect(branch).toHaveValue(a);
    expect(requests.filter(r=>r.action==="subscription").map(r=>r.command.op)).toEqual(["read","export"]);
  } else if (stage === "expired") {
    await goto("overview");
    await expect(page.getByText("Access restricted")).toBeVisible();
    await expect(link("Support")).toBeVisible();
    if (process.env.RU5_SHOTS) await page.screenshot({path:process.env.RU5_SHOTS+"/expired.png"});
    expect(requests.some(r=>["reports","dashboard"].includes(r.action))).toBe(false);
    await link("Subscription").click();
    await expect(page.getByText(/Growth · restricted/i)).toBeVisible();
    await expect(button("Download branch members")).toBeEnabled();
    await expect(link("Members")).toHaveCount(0);
    const waiting = page.waitForEvent("download");
    await button("Download branch members").click();
    const file = await waiting;
    const data = JSON.parse(readFileSync(await file.path(), "utf8"));
    expect(data.members.map(row => row[0])).toEqual(["A101"]);
    await file.delete();
    const logout = await page.evaluate(async () => {
      const res = await fetch("/api/access", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({action:"logout"}),
      });
      const channel = new BroadcastChannel("gymos-session");
      channel.postMessage("changed");
      channel.close();
      return res.status;
    });
    expect(logout).toBe(200);
    await expect(page.getByText("Access restricted")).toBeVisible();
    await expect(button("Download branch members")).toHaveCount(0);
  }
  console.log("Owner shell passed",stage);
} finally {
  await browser.close();
}
