import { expect, it } from "vitest";
import { authority } from "../lib/host";

it("uses the canonical host independent of forwarded values", () => {
  const headers = new Headers({
    host: "A.localhost:3000",
    origin: "http://a.localhost:3000",
    "x-forwarded-host": "other.localhost",
  });
  expect(authority(headers, false)).toBe("a.localhost");
  expect(authority(headers, true)).toBeUndefined();
});
it.each([
  "a..localhost",
  "evil.org",
  "a.localhost.",
  "invalid:123456",
  "-bad.localhost",
  "a.localhost,b.localhost",
])("rejects %s", (host) => {
  expect(
    authority(new Headers({ host, origin: "http://" + host }), false),
  ).toBeUndefined();
});
it("requires exact HTTPS origins for staging", () => {
  const headers = new Headers({
    host: "demo.example.org",
    origin: "https://demo.example.org",
  });
  expect(authority(headers, true)).toBe("demo.example.org");
  headers.set("origin", "https://other.example.org");
  expect(authority(headers, true)).toBeUndefined();
});
