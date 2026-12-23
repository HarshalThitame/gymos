import { expect, it, vi } from "vitest";
import { passwordScreen } from "../server/password-screen";

const padding = Array.from({ length: 800 }, (_, n) => n.toString(16).padStart(35, "0") + ":0").join("\r\n");
const suffix = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";
it("sends only the five-character range prefix and rejects a known match", async () => {
  const request = vi.fn(async () => new Response(padding + "\r\n" + suffix + ":12"));
  expect(await passwordScreen("password", request)).toBe("blocked");
  expect(request).toHaveBeenCalledWith("https://api.pwnedpasswords.com/range/5BAA6",
    expect.objectContaining({ headers: { "Add-Padding": "true" }, redirect: "error", cache: "no-store" }));
});
it("ignores zero-count padding", async () => {
  expect(await passwordScreen("password", async () => new Response(padding + "\n" + suffix + ":0"))).toBe("clear");
});
it("fails closed on malformed, truncated, oversized or unavailable responses", async () => {
  for (const body of ["", padding + "\nBAD", "0".repeat(512001)])
    expect(await passwordScreen("sample", async () => new Response(body))).toBe("unavailable");
  expect(await passwordScreen("sample", async () => new Response(null, { status: 429 }))).toBe("unavailable");
  expect(await passwordScreen("sample", async () => { throw Error(); })).toBe("unavailable");
});
