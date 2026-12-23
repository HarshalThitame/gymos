import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import process from "node:process";
import { telegramEndpoint } from "../../jobs/automation.ts";

export function privateChat(updates, challenge) {
  const message = updates.find(({ message: m }) => m?.text === challenge &&
    m.chat?.type === "private" && Number.isSafeInteger(m.chat.id) && m.chat.id > 0 &&
    m.from?.id === m.chat.id && m.from.is_bot === false)?.message;
  return message?.chat.id;
}

async function pair() {
  const token = readFileSync(0, "utf8").trim();
  const url = telegramEndpoint(token, "getUpdates");
  const challenge = "/start " + randomBytes(16).toString("hex");
  process.stdout.write("Send this privately to your dedicated GYMOS bot within two minutes\n" + challenge + "\n");
  const end = Date.now() + 120000;
  while (Date.now() < end) {
    const response = await globalThis.fetch(url, {
      method: "POST", redirect: "error", signal: globalThis.AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timeout: 8 }),
    });
    if (!response.ok) throw Error();
    const updates = await response.json();
    if (updates.ok !== true) throw Error();
    const id = privateChat(updates.result, challenge);
    if (id && Date.now() < end) {
      writeFileSync(".env.gymos-telegram.local",
        "GYMOS_TELEGRAM_TOKEN=" + token + "\nGYMOS_TELEGRAM_CHAT_ID=" + id + "\n",
        { flag: "wx", mode: 0o600 });
      process.stdout.write("Private chat paired locally. Monitor activation is separate.\n");
      return;
    }
    await delay(1500);
  }
  throw Error();
}

if (import.meta.main) pair().catch(() => {
  process.stderr.write("Pairing failed. Check the dedicated bot token, private message, polling access and local file.\n");
  process.exitCode = 1;
});
