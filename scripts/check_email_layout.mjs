import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { events, renderEmail } from "../jobs/email-template.ts";
const output = globalThis.process.argv[2];
if (output) await mkdir(output,{recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("**/*", route => route.abort());
  let checks = 0;
  for (const event of [...events,"renewal","tomorrow"]) {
    const {html} = await renderEmail(event==="tomorrow"?"renewal":event,{
      gym:"Summit Fitness Club", host:"summit.example.org",reply:"reception@example.org",
      paise:"249900",date:"2027-01-18",
    },event==="tomorrow"?1:7);
    for(const width of [320,390,900]) for(const colorScheme of ["dark","light"]) {
      await page.setViewportSize({width,height:850});
      await page.emulateMedia({colorScheme});
      await page.setContent(html);
      assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth));
      assert.ok((await page.locator(".btn").boundingBox()).height>=44);
      assert.equal(await page.locator(".card").evaluate(el=>globalThis.getComputedStyle(el).backgroundColor),
        colorScheme==="dark"?"rgb(25, 34, 45)":"rgb(255, 255, 255)");
      if(output && width===390) await page.screenshot({path:output+"/"+event+"-"+colorScheme+".png",fullPage:true});
      checks++;
    }
  }
  globalThis.console.log(checks+" layouts passed");
} finally { await browser.close(); }
