import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import console from "node:console";

const [token, id, monthly, version] = JSON.parse(readFileSync(0, "utf8"));
const url = "http://admin.localhost:3459";
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: {width:1440,height:960} });
  await context.addCookies([{url, name:"gymos", value:token, httpOnly:true}]);
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const button = name => page.getByRole("button", { name, exact:true });
  let posts = 0;
  await page.route("**/api/access", route => {
    const cmd = route.request().postDataJSON()?.command;
    if (cmd?.op === "revisePlan") {
      if (cmd.id !== id || cmd.monthly !== monthly + 1 || ++posts > 1)
        return route.abort();
    }
    return route.continue();
  });
  await page.goto(url+"/admin");
  await button("Plans & pricing").click();
  await button("Revise plan for Growth").click();
  await page.getByLabel("Audit reason").fill("Isolated SA10 review");
  await page.getByLabel(/Monthly price/).fill(((monthly+1)/100).toFixed(2));
  await button("Review changes").click();
  await button("Publish version").click();
  await expect(page.locator(".mg-toast")).toContainText("v"+(version+1)+" published.");
  expect(posts).toBe(1);
  await page.screenshot({path:"design/sa10/pricing/published-isolated.png"});
  console.log("Real browser publication acknowledged with exactly one request");
} finally {
  await browser.close();
}
