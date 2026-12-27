import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import console from "node:console";

const [port, host, email, password, secret] = JSON.parse(readFileSync(0,"utf8"));
if (!/^test-[a-f0-9]+\.localhost$/.test(host) || !Number.isInteger(port) ||
  !/^[a-f0-9]+@example\.org$/.test(email)) throw Error("Expected disposable owner");
const url = "http://"+host+":"+port;
const browser = await chromium.launch();
try {
  const context = await browser.newContext({viewport:{width:320,height:850}});
  const page = await context.newPage();
  const click = name => page.getByRole("button",{name,exact:true}).click();
  const next = randomBytes(20).toString("hex");
  const api = data => page.request.post(url+"/api/access",{headers:{Origin:url},data});
  const wait = () => page.waitForResponse(r=>r.url().endsWith("/api/access"));
  const readCode = async previous => {
    const root = "http://127.0.0.1:55324/api/v1/";
    for(let i=0;i<30;i++){
      const box = await (await globalThis.fetch(root+"messages")).json();
      const mail = box.messages.find(m=>m.To.some(a=>a.Address===email));
      if(mail && mail.ID!==previous){
        const body=await (await globalThis.fetch(root+"message/"+mail.ID)).json();
        const code=body.Text.match(/\b\d{6}\b/)?.[0];
        if(!code) throw Error("Recovery template missing OTP");
        return {code,id:mail.ID};
      }
      await page.waitForTimeout(300);
    }
    throw Error("No local recovery mail");
  };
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
  await page.goto(url+"/login");
  await click("Forgot password?");
  await page.getByLabel("Registered email").fill(email);
  await click("Send reset code");
  await page.getByLabel("Email reset code").waitFor();
  const first = await readCode();
  const attempt = {action:"resetPassword",email,password:next};
  expect((await api({...attempt,code:first.code})).status()).toBe(403);
  expect((await api({action:"login",email,password:next})).ok()).toBe(false);
  console.log("Missing authenticator denied and password unchanged");
  const result=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
  expect(result.violations.map(v=>v.id)).toEqual([]);
  expect(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth)).toBe(320);
  await page.waitForTimeout(1200);
  await click("Resend reset code");
  const second = await readCode(first.id);
  await page.getByLabel("Email reset code").fill(second.code);
  await page.getByLabel("New password").fill(next);
  const authenticator=totp();
  await page.getByLabel("Authenticator code").fill(authenticator);
  const reset=wait();
  await click("Update password");
  expect((await reset).status()).toBe(200);
  await expect(page.getByText(/Password updated/)).toBeVisible();
  expect((await context.cookies()).some(c=>c.name==="gymos")).toBe(false);
  expect((await api({...attempt,code:second.code,authenticator})).ok()).toBe(false);
  expect((await api({action:"login",email,password})).ok()).toBe(false);
  const signed=await api({action:"login",email,password:next});
  expect((await signed.json()).state).toBe("mfa");
  console.log("320px axe, Mailpit reset, OTP replay denial, old password denied, new login requires MFA");
} finally {
  await browser.close();
}
