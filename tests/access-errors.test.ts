import { expect, it } from "vitest";
import { accessFailure } from "../lib/access-errors";

it("keeps provider and transport failures separate from authorization", () => {
  for (const code of ["AUTH_UNAVAILABLE", "ECONNRESET", "08006", "57P03", "CONNECT_TIMEOUT"]) {
    expect(accessFailure(Object.assign(new Error("sensitive"), { code })))
      .toEqual([503, "Access unavailable"]);
  }
  for (const error of [null, new Error("sensitive"), Object.assign(new Error("data"), { code: "42501" })]) {
    expect(accessFailure(error)).toEqual([403, "Access denied"]);
  }
});

it("preserves existing operation-specific responses", () => {
  for (const [code, status, message] of [
    ["P0404", 404, "Member unavailable"],
    ["P0409", 409, "revision"],
    ["P0410", 409, "slug"],
    ["P0411", 409, "Preview capacity"],
    ["P0422", 422, "Operation ineligible"],
  ]) {
    expect(accessFailure(Object.assign(new Error("private"), { code })))
      .toEqual([status, message]);
  }
});
