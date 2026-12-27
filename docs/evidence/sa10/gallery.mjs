/* global document */
import console from "node:console";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1110, height: 640 } });
  await page.goto(pathToFileURL(resolve("design/sa10/index.html")).href);
  const result = await page.evaluate(async () => {
    const images = Array.from(document.images);
    for (const image of images) {
      image.loading = "eager";
      if (image.parentElement.href !== image.src) throw Error(image.src);
      await image.decode();
      if (!image.naturalWidth) throw Error(image.src);
    }
    return images.length;
  });
  console.log("All linked images decoded", result);
  await page.evaluate(() => {
    const sheet = document.createElement("div");
    for (const src of ["auth/1440-light", "gyms/detail-390-dark", "pricing/plans-320-light", "sales/sales-390-dark", "support/closed-320-dark", "monitor/email-390-light", "records/audit-1440-dark"]) {
      const image = document.querySelector('img[src="'+src+'.png"]');
      if (!image) throw Error(src);
      image.style.cssText = "object-fit:cover;object-position:top;width:" + (src.includes("1440") ? "490px" : "195px") + ";height:290px";
      sheet.append(image);
    }
    sheet.style.cssText = "display:flex;flex-wrap:wrap;gap:5px";
    document.body.style.padding="0";
    document.body.replaceChildren(sheet);
  });
  await page.screenshot({path:"/tmp/sa10-inspect.png"});
} finally {
  await browser.close();
}
