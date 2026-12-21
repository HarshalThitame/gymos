import { expect, it } from "vitest";
import {
  fields,
  websiteAction,
  enquiryAction,
} from "../features/website-builder/schema";

const base = {
  action: "website",
  branch: "9cedcddb-4ef9-4f47-89b3-05444f51ebf9",
};
const draft = {
  name: "Gym",
  headline: "Train",
  address: "Pune",
  hours: "Daily",
  phone: "9000000001",
  plans: "Monthly",
  offer: "",
  description: "Fitness",
  trainers: "",
  theme: "Luxury",
  palette: "Classic",
  video: "",
};
it("accepts typed draft fields", () =>
  expect(fields.parse(draft)).toEqual(draft));
it.each([
  { theme: "custom" },
  { video: "https://evil.test" },
  { name: "<img>" },
  { cover: "data:text/html" },
  { palette: "#fff" },
  { plans: "a".repeat(501) },
])("rejects unsafe fields %j", (patch) => {
  expect(fields.safeParse({ ...draft, ...patch }).success).toBe(false);
});
it.each([
  { op: "media", slot: "cover", image: "<svg/>" },
  { op: "publish", tenant: "foreign" },
  { op: "restore", version: 0 },
  { op: "publish", revision: 0 },
])("rejects invalid command %j", (cmd) => {
  expect(
    websiteAction.safeParse({ ...base, command: { revision: 1, ...cmd } })
      .success,
  ).toBe(false);
});
const enquiry = {
  action: "enquiry",
  message: "Trial",
  phone: "9000000001",
  consent: true,
  revision: 1,
};
it("accepts a consenting enquiry", () =>
  expect(enquiryAction.parse(enquiry)).toEqual(enquiry));
it.each([
  { consent: false },
  { phone: "0000000000" },
  { message: " " },
  { tenant: "other" },
])("rejects enquiry %j", (patch) => {
  expect(enquiryAction.safeParse({ ...enquiry, ...patch }).success).toBe(false);
});
