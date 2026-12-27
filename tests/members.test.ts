import { it, expect } from "vitest";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import {
  memberAction,
  phone,
  type RecordInput,
} from "../features/members/schema";
import { readMembers, writeMembers } from "../features/members/spreadsheet";
const rows: RecordInput[] = [
  {
    member_no: "001",
    name: "स्नेहा जोशी",
    status: "active",
    phone: "+919876543210",
  },
  {
    member_no: "M-2",
    name: "A. D'Souza",
    status: "archived",
    phone: "+14155552671",
  },
];
it.each(["csv", "xlsx"] as const)(
  "round-trips %s with leading zero, Unicode and apostrophe",
  (fmt) => {
    expect(readMembers(writeMembers(rows, fmt), fmt)).toEqual({
      rows,
      issues: [],
    });
  },
);
it("neutralizes CSV and emits text cells in XLSX", () => {
  const data = [{ ...rows[0]!, name: "=1+2" }];
  expect(writeMembers(data, "csv").toString()).toContain(
    `"'=1+2","'+919876543210"`,
  );
  const xml = strFromU8(
    unzipSync(writeMembers(data, "xlsx"))["xl/worksheets/sheet1.xml"]!,
  );
  expect(xml).toContain("<t>=1+2</t>");
  expect(xml).not.toContain("<f>");
});
it("normalizes shared Indian phones and rejects malformed values", () => {
  expect(phone.parse("98765 43210")).toBe("+919876543210");
  expect(phone.parse("+91-9876543210")).toBe("+919876543210");
  expect(phone.safeParse("123").success).toBe(false);
});
it("returns invalid row numbers without applying duplicate identifiers", () => {
  const raw = Buffer.from(
    "member_no,name,phone,status\nM1,Anita,9876543210,active\nm1,Anita,9876543210,active\nM2,=FAKE(),123,active",
  );
  expect(readMembers(raw, "csv").issues.map((i) => i.row)).toEqual([2, 3]);
});
it.each(["formula", "macro", "oversize", "doctype"])("rejects %s", (kind) => {
  const files = unzipSync(writeMembers(rows, "xlsx"));
  const key = "xl/worksheets/sheet1.xml";
  if (kind === "formula")
    files[key] = strToU8(
      strFromU8(files[key]!).replace("<t>001", "<f>1</f><t>001"),
    );
  if (kind === "macro") files["xl/vbaProject.bin"] = new Uint8Array(2);
  if (kind === "oversize") files["extra.xml"] = new Uint8Array(4200000);
  if (kind === "doctype")
    files[key] = strToU8("<!DOCTYPE worksheet>" + strFromU8(files[key]!));
  expect(() => readMembers(zipSync(files), "xlsx")).toThrow();
});
it("handles shared strings", () => {
  const files = unzipSync(writeMembers(rows, "xlsx"));
  files["xl/sharedStrings.xml"] = strToU8("<sst><si><t>001</t></si></sst>");
  const key = "xl/worksheets/sheet1.xml";
  files[key] = strToU8(
    strFromU8(files[key]!).replace(
      't="inlineStr"><is><t>001</t></is>',
      't="s"><v>0</v>',
    ),
  );
  expect(readMembers(zipSync(files), "xlsx").rows).toEqual(rows);
});
it("requires adult confirmation and rejects forged scope", () => {
  const base = {
    action: "members",
    branch: "12345678-1234-4123-8123-123456789abc",
    command: {
      op: "create",
      member_no: "M1",
      name: "Member Name",
      phone: "9876543210",
      reviewed: false,
    },
  };
  expect(memberAction.safeParse(base).success).toBe(false);
  const data = { ...base, command: { ...base.command, adult: true } };
  expect(memberAction.safeParse(data).success).toBe(true);
  expect(
    memberAction.safeParse({ ...data, tenant_id: base.branch }).success,
  ).toBe(false);
});

it("limits owner directory filters, ordering and cursor to the supported contract", () => {
  const parse = (owner: object, after = "A-25") => memberAction.safeParse({
    action: "members", branch: "12345678-1234-4123-8123-123456789abc",
    command: { op: "list", status: "all", query: "", owner, after },
  }).success;
  const options = { filter: "ready", sort: "end" };
  expect(parse(options)).toBe(true);
  expect(parse({ ...options, tenant: "other" })).toBe(false);
  expect(parse({ ...options, sort: "phone" })).toBe(false);
  expect(parse({ ...options, filter: "private" })).toBe(false);
  expect(parse(options, "invalid cursor")).toBe(false);
});
