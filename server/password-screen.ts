import { createHash } from "node:crypto";

// SHA-1 is the Pwned Passwords range protocol identifier. Never persist it.
export async function passwordScreen(password: string, request = fetch) {
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  try {
    const response = await request("https://api.pwnedpasswords.com/range/" + hash.slice(0, 5), {
      method: "GET", headers: { "Add-Padding": "true" }, cache: "no-store",
      credentials: "omit", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 200 || !response.body) return "unavailable";
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.length > 512000) {
        await reader.cancel();
        return "unavailable";
      }
    }
    const rows = (text + decoder.decode()).trim().split(/\r?\n/);
    if (rows.length < 800) return "unavailable";
    let hit = false;
    for (const row of rows) {
      if (!/^[0-9A-F]{35}:\d+$/i.test(row)) return "unavailable";
      if (row.slice(0, 35).toUpperCase() === hash.slice(5) && Number(row.slice(36)) > 0)
        hit = true;
    }
    return hit ? "blocked" : "clear";
  } catch {
    return "unavailable";
  }
}
