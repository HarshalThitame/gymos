import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readMembers } from "../features/members/spreadsheet";

it.each(["starter", "growth", "professional"])(
  "accepts the synthetic %s training file in the member importer",
  (tier) => {
    const gym = ["starter", "growth", "professional"].indexOf(tier) + 1;
    const data = readFileSync(`docs/pilot/${tier}.csv`);
    expect(readMembers(data, "csv")).toEqual({
      issues: [],
      rows: Array.from({ length: gym + 1 }, (_, i) => ({
        member_no: `M${i + 1}`,
        name: `Sample ${tier} ${String.fromCharCode(65 + i)}`,
        phone: `+91900000000${i + 1}`,
        status: "active",
      })),
    });
  },
);
