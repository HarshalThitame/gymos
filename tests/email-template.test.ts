import { expect, it } from "vitest";
import sharp from "sharp";
import { renderEmail, events } from "../jobs/email-template";

const facts = {
  gym: "Lift & Move", host: "gym.example.org", reply: "desk@example.org",
  date: "2027-01-02", paise: "12345678",
};

it.each(events)("renders %s in both formats", async event => {
  const mail = await renderEmail(event, facts);
  expect(mail.html).toContain(mail.subject);
  expect(mail.text).toContain(mail.subject);
  expect(mail.html).toContain("https://gym.example.org/");
  if (event.startsWith("ticket_") || event==="trial") {
    expect(mail.sender).toBe("GYMCREST");
    expect(mail.reply_to).toBeUndefined();
    expect(mail.html).not.toContain(facts.gym);
  } else {
    expect(mail.sender).toBe("Lift & Move via GYMCREST");
    expect(mail.reply_to).toBe(facts.reply);
    expect(mail.html).toContain("Lift &amp; Move");
  }
});
it("formats integer paise exactly and keeps dates in the supplied calendar day", async () => {
  const mail = await renderEmail("invoice",facts);
  for(const part of [mail.html,mail.text]) {
    expect(part).toContain("₹1,23,456.78");
    expect(part).toContain("2 January 2027");
  }
  expect((await renderEmail("receipt",{...facts,paise:"9007199254740993"})).text)
    .toContain("₹9,00,71,99,25,47,409.93");
});
it.each([1,7] as const)("includes preferences for the %i-day reminder", async days => {
  const mail = await renderEmail("renewal",facts,days);
  expect(mail.text).toContain(days===1 ? "1 day." : "7 days.");
  expect(mail.html).toContain("/me/preferences");
});
it("excludes forged headers, markup and untrusted paths",async () => {
  const mail = await renderEmail("receipt",{...facts,gym:'<img src=x>',host:'gym.example.org/@other.org',reply:"x@example.org\nBcc: a@example.org"});
  expect(mail.html).not.toContain("<img");
  expect(mail.html).not.toContain("href=");
  expect(mail.reply_to).toBeUndefined();
  await expect(renderEmail("invoice",{...facts,gym:"Gym\r\nBcc: x"})).rejects.toThrow();
  await expect(renderEmail("invoice",{gym:"Gym"})).rejects.toThrow();
});
it("embeds a resized logo and survives a corrupt image",async () => {
  const logo = (await sharp({create:{width:64,height:64,channels:3,background:"teal"}}).webp().toBuffer()).toString("base64");
  const mail = await renderEmail("receipt",{...facts,logo});
  expect(mail.attachments?.[0]?.content_id).toBe("gym-logo");
  expect(mail.html).toContain("cid:gym-logo");
  expect((await renderEmail("receipt",{...facts,logo:"bad"})).attachments).toBeUndefined();
});

it.each(["dues", "trial"] as const)("routes %s unsubscribe to the correct authenticated settings", async event => {
  const mail = await renderEmail(event, facts);
  for (const part of [mail.html, mail.text])
    expect(part).toContain("https://gym.example.org" + (event === "trial" ? "/desk/email" : "/me/preferences"));
  expect(mail.html).toContain("unsubscribe");
});
