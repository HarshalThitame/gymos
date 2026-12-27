import { z } from "zod";

const notice = z.strictObject({
  incident: z.string().regex(/^[1-9]\d*$/),
  event: z.enum(["open", "recovered"]),
});

export async function alertOperator(raw: unknown, endpoint: string, request = fetch) {
  const event = notice.parse(raw);
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw Error("Invalid alert URL");
  const response = await request(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": "gymos-staging-" + event.incident + "-" + event.event,
    },
    body: JSON.stringify(event),
  });
  if (!response.ok) throw Error("Alert failed");
  return event;
}

export function telegramEndpoint(token: string, method: "getUpdates" | "sendMessage") {
  if (!/^[1-9]\d{0,15}:[a-zA-Z0-9_-]{30,100}$/.test(token)) throw Error("Invalid bot token");
  return "https://api.telegram.org/bot" + token + "/" + method;
}

export async function notifyOperator(raw: unknown, config: {
  GYMOS_TELEGRAM_TOKEN?: string;
  GYMOS_TELEGRAM_CHAT_ID?: string;
  GYMOS_ALERT_URL?: string;
}, request = fetch, channel: "mail" | "operations" | undefined = undefined) {
  const token = config.GYMOS_TELEGRAM_TOKEN;
  const chat = config.GYMOS_TELEGRAM_CHAT_ID;
  if (!token && !chat) return alertOperator(raw, config.GYMOS_ALERT_URL ?? "", request);
  const event = notice.parse(raw);
  if (!token || !chat || config.GYMOS_ALERT_URL || !/^[1-9]\d{0,15}$/.test(chat)
    || !Number.isSafeInteger(Number(chat))) throw Error("Invalid alert configuration");
  const status = event.event === "open" ? "⚠️ Issue detected. Please check the affected jobs."
    : "✅ Recovered. All checks for this alert are passing.";
  try {
    const response = await request(telegramEndpoint(token, "sendMessage"), {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: Number(chat), protect_content: true,
        text: "GYMCREST staging · " + (channel === "mail" ? "Email · " : channel ? "Automation · " : "") + "#" + event.incident + "\n" + status }),
    });
    if (!response.ok) throw Error();
    z.object({ ok: z.literal(true), result: z.object({
      message_id: z.number().int().positive(),
      chat: z.object({ type: z.literal("private"), id: z.literal(Number(chat)) }),
    }) }).parse(await response.json());
    return event;
  } catch {
    throw Error("Telegram alert failed");
  }
}
