import { z } from "zod";


export const events = [
  "invoice", "receipt", "refund", "membership_started", "membership_cancelled",
  "ticket_opened", "ticket_reply", "ticket_resolved", "dues", "trial",
] as const;
type Event = typeof events[number] | "renewal";
const copy: Record<Event, [string, string, string, string, string]> = {
  trial: ["Subscription", "Your GYMCREST trial ends soon", "Choose a subscription before your trial ends to keep using GYMCREST.", "View subscription", "/desk/subscription"],
  dues: ["Billing", "Outstanding membership balance", "Review your balance and contact reception to arrange payment.", "View billing", "/me/receipts"],
  invoice: ["Billing", "Your invoice is ready", "Review the charges and any payments already made in your member account.", "View billing", "/me/receipts"],
  receipt: ["Billing", "Payment received", "Your gym recorded your payment. You can find your receipt in your member account.", "View receipts", "/me/receipts"],
  refund: ["Billing", "Refund recorded", "Your gym recorded a refund. Contact reception if you have questions about when it will reach you.", "View billing", "/me/receipts"],
  membership_started: ["Membership", "Your membership is confirmed", "Check the start date below and open your pass before your first visit.", "View my pass", "/me/pass"],
  membership_cancelled: ["Membership", "Membership cancelled", "Your gym recorded this cancellation. Contact reception if you did not request it.", "View membership", "/me/pass"],
  renewal: ["Membership", "Membership renewal reminder", "Contact reception to renew and keep your access active.", "View my pass", "/me/pass"],
  ticket_opened: ["Support", "We received your request", "Your support ticket is open. Sign in to follow the conversation.", "View tickets", "/desk/support"],
  ticket_reply: ["Support", "You have a new reply", "The GYMCREST support team replied to your ticket. Sign in to read the message.", "Read reply", "/desk/support"],
  ticket_resolved: ["Support", "Your ticket is closed", "You can still review the conversation in your support history.", "View tickets", "/desk/support"],
};
const facts = z.strictObject({
  gym: z.string().trim().min(1).max(100).regex(/^[^\p{Cc}\p{Cf}]+$/u),
  host: z.string().optional(), reply: z.string().optional(),
  logo: z.string().max(88000).optional(),
  paise: z.string().regex(/^[1-9]\d{0,18}$/).optional(),
  date: z.iso.date().optional(),
});
const escape = (s: string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
async function logo(data?: string) {
  if (!data) return;
  try {
    if ("Deno" in globalThis) {
      // Native sharp is unavailable on Edge. Only forward the stored, bounded WebP.
      const bytes = atob(data);
      if (bytes.length > 65536 || !bytes.startsWith("RIFF") || bytes.slice(8,12)!=="WEBP") return;
      return { filename:"gym.webp", content:data, content_id:"gym-logo" };
    }
    const moduleName = "sharp";
    const { default: sharp } = await import(moduleName);
    const image = sharp(Buffer.from(data,"base64"), { limitInputPixels: 4096000 });
    if ((await image.metadata()).format !== "webp") return;
    const png = await image.resize(96,96,{fit:"contain",background:"#ffffff"}).png().toBuffer();
    return { filename:"gym.png", content:png.toString("base64"), content_id:"gym-logo" };
  } catch { return; }
}

// Only use database-resolved branding. No arbitrary links, HTML or message bodies.
export async function renderEmail(event: Event, raw: unknown, days?: 1|7) {
  const f = facts.parse(raw);
  const support = event.startsWith("ticket_") || event === "trial";
  const [category, subject, description, action, path] = copy[event];
  const name = support ? "GYMCREST" : f.gym;
  const display = name.replace(/[^\p{L}\p{M}\p{N} &'-]/gu," ").replace(/\s+/g," ").trim();
  const sender = support || !display || ["GYMOS", "GYMCREST"].includes(display.toUpperCase()) ? "GYMCREST" : display+" via GYMCREST";
  const host = f.host && z.hostname().safeParse(f.host).success && /\.[a-z]{2,}$/i.test(f.host)
    && !/\.(localhost|local)$/i.test(f.host) ? "https://"+f.host : "";
  const url = host && host+path;
  const image = support ? undefined : await logo(f.logo);
  const reply = !support && z.email().safeParse(f.reply).success ? f.reply : undefined;
  const rows: [string,string][] = [];
  if (["invoice","receipt","refund","dues"].includes(event)) {
    if (!f.paise) throw Error("Missing amount");
    const amount=BigInt(f.paise);
    rows.push([event==="dues" ? "Outstanding" : event==="invoice" ? "Invoice total" : event==="refund" ? "Refund amount" : "Amount paid",
      "₹"+(amount/100n).toLocaleString("en-IN")+"."+(amount%100n).toString().padStart(2,"0")]);
  }
  const labels: Partial<Record<Event,string>> = {dues:"Due date",trial:"Trial end",invoice:"Due date",renewal:"Last valid date",membership_started:"Start date",membership_cancelled:"Cancellation date"};
  const label = labels[event];
  if (label) {
    if (!f.date) throw Error("Missing date");
    rows.push([label,new Intl.DateTimeFormat("en-GB",{dateStyle:"long",timeZone:"UTC"}).format(new Date(f.date))]);
  }
  if (event==="renewal" && days!==1 && days!==7) throw Error("Invalid renewal offset");
  const title = event==="renewal" ? (days===1 ? "Your pass expires tomorrow" : "One week left on your pass") : subject;
  const body = event==="renewal" ? "Your membership expires in "+days+(days===1?" day. ":" days. ")+description : description;
  const prefs = event==="trial" ? "To unsubscribe, open Email settings in your gym desk." : event==="renewal" || event==="dues" ? "To stop reminders, open Preferences in your member app." : "";
  const prefLink = prefs && host ? host+(event==="trial" ? "/desk/email" : "/me/preferences") : "";
  const text = [name, title,body,...rows.map(([k,v])=>k+": "+v),url && action+" — "+url,
    reply && "Contact "+reply,prefs,prefLink,"GYMCREST"].filter(Boolean).join("\n\n");
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>${subject}</title><style>
:root{color-scheme:light dark}a:focus{outline:3px solid #d97706;outline-offset:4px}
@media(max-width:480px){.pad{padding:24px 20px!important}h1{font-size:27px!important}}
@media(prefers-color-scheme:dark){.bg{background:#10151d!important}.card{background:#19222d!important;color:#f4f7fa!important}
.panel{background:#233441!important}.sub{color:#c0ced9!important}.accent{color:#5eead4!important}.btn{background:#5eead4!important;color:#10151d!important}}
</style></head>
<body class="bg" style="margin:0;background:#f6f8fa;font:16px/1.55 Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${escape(body)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" class="card" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;text-align:left;background:#fff;color:#121923;border-radius:16px;border-top:5px solid #115e59;overflow-wrap:anywhere;table-layout:fixed">
<tr><td class="pad" style="padding:36px">
${image?'<img alt="" src="cid:gym-logo" width="48" height="48" style="display:block;border-radius:10px;margin-bottom:12px">':""}
<strong style="font-size:19px">${escape(name)}</strong>
<div class="accent" style="color:#115e59;margin-top:32px;font:bold 12px Arial;letter-spacing:2px">${category.toUpperCase()}</div>
<h1 style="margin:8px 0 16px;font-size:32px;line-height:1.15">${title}</h1>
<p class="sub" style="color:#435465;margin:0 0 24px">${escape(body)}</p>
${rows.length?`<div class="panel" style="background:#edf7f5;padding:8px 20px;border-radius:12px;margin-bottom:24px">${rows.map(([k,v])=>`<div style="padding:10px 0"><span class="sub" style="font-size:14px;color:#435465">${k}</span><br><strong style="font-size:21px">${escape(v)}</strong></div>`).join("")}</div>`:""}
${url?`<a href="${url}" class="btn" style="display:inline-block;background:#115e59;color:white;border-radius:9px;padding:13px 22px;font-weight:bold;text-decoration:none">${action} &rarr;</a>`:""}
${reply?`<p>Contact <a class="accent" style="color:#115e59" href="mailto:${escape(reply)}">${escape(reply)}</a></p>`:""}
<div class="sub" style="border-top:1px solid #94a3b8;margin-top:28px;padding-top:18px;color:#435465;font-size:14px">
${prefs?`<p style="margin:0 0 16px">${prefLink?`<a class="accent" href="${prefLink}" style="color:#115e59">Manage reminders or unsubscribe</a>.`:prefs}</p>`:""}
<strong style="letter-spacing:2px">GYMCREST</strong></div></td></tr></table></td></tr></table></body></html>`;
  return {sender,subject,html,text,...(reply?{reply_to:reply}:{}),...(image?{attachments:[image]}:{})};
}
