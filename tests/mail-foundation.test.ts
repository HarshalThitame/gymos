import { expect, it } from "vitest";
import { stagingMailConfig } from "../jobs/renewals";

const ref = "a".repeat(20);
const fixture = {
  APP_ENV: "staging",
  GYMOS_ENABLE_RENEWALS: "yes",
  STAGING_SUPABASE_REF: ref,
  GYMOS_MAIL_URL: `postgres://gymos_mail:fixture@db.${ref}.supabase.co/postgres`,
  GYMOS_MAIL_FROM: "notifications@gymos.harshalcreative.site",
  GYMOS_STAGING_RESEND_KEY: "re_" + "fixture".repeat(3),
  GYMOS_MAIL_RECIPIENTS: " Pilot@example.org, test@example.org ",
};

it("normalizes only the approved staging inboxes", () => {
  expect(stagingMailConfig(fixture).env.GYMOS_MAIL_RECIPIENTS)
    .toEqual(["pilot@example.org", "test@example.org"]);
});

it.each([
  ["APP_ENV", "production"],
  ["GYMOS_ENABLE_RENEWALS", "no"],
  ["GYMOS_MAIL_FROM", "desk@example.org"],
  ["GYMOS_MAIL_RECIPIENTS", "*"],
  ["GYMOS_MAIL_RECIPIENTS", ""],
  ["GYMOS_MAIL_RECIPIENTS", Array(21).fill("x@example.org").join(",")],
  ["STAGING_SUPABASE_REF", "b".repeat(20)],
  ["GYMOS_MAIL_URL", fixture.GYMOS_MAIL_URL.replace("gymos_mail", "postgres")],
  ["GYMOS_STAGING_RESEND_KEY", ""],
  ["GYMOS_STAGING_RESEND_KEY", "invalid-secret"],
  ["RESEND_API_KEY", "shared"],
  ["NEXT_PUBLIC_RESEND_API_KEY", "exposed"],
  ["GYMOS_PRODUCTION_RESEND_KEY", "mixed"],
  ["RAZORPAY_KEY_SECRET", "mixed"],
  ["SUPABASE_SERVICE_ROLE_KEY", "mixed"],
])("blocks unsafe %s before opening a connection", (key, value) => {
  expect(() => stagingMailConfig({ ...fixture, [key]: value }))
    .toThrow(/^Invalid (isolated mail configuration|staging mail database)$/);
});
