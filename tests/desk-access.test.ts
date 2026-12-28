import { expect, it } from "vitest";
import { canVisit, groupGrants, primary, secondary, selectDeskBranch } from "../components/ui/desk-access";

const owner = {id:"a", code:"A", role:"owner", directory:true, reports:true, website:true, leads:true};
const reception = {...owner, id:"b", code:"B", role:"reception", reports:false, website:false, leads:false};
const all = [...primary, ...secondary];

it("does not combine an owner role with reception on another branch", () => {
  const branches = groupGrants([owner, reception]);
  const branch = selectDeskBranch(branches, "b", "Overview")!;
  expect(all.filter(t => canVisit(branch, t))).toEqual(["Overview","Members","Memberships","Attendance","Finance"]);
  expect(canVisit(branch,"Front desk")).toBe(true);
  expect(canVisit(branches[0]!,"Front desk")).toBe(false);
  expect(selectDeskBranch(branches, "gone", "Overview")).toBeUndefined();
  expect(selectDeskBranch(branches, null, "Settings")?.id).toBe("a");
});

it("keeps same-branch roles independent of grant order", () => {
  const member = {...owner, role:"member", directory:false, reports:false};
  for (const rows of [[owner,member],[member,owner]]) {
    const branches = groupGrants(rows);
    expect(branches).toHaveLength(1);
    expect(all.filter(t => canVisit(branches[0]!, t))).toEqual(all);
  }
  expect(groupGrants([member])).toEqual([]);
});

it("keeps owner recovery reachable without directory entitlement", () => {
  const branches = groupGrants([{...owner,directory:false}]);
  expect(all.filter(t => canVisit(branches[0]!, t))).toEqual(["Subscription","Email","Support"]);
});

it("restricts managers and ignores revoked branches", () => {
  const branches = groupGrants([{...owner,role:"manager"}]);
  expect(all.filter(t=>!canVisit(branches[0]!,t))).toEqual(["Settings","Subscription","Email","Support"]);
  expect(selectDeskBranch(branches,"b","Members")).toBeUndefined();
});

it("keeps the coach switcher limited to trainer grants and separate from desk access", () => {
  const trainer = {...reception,role:"trainer",directory:false};
  const rows = groupGrants([owner,trainer,reception],true);
  expect(rows.map(r=>r.roles)).toEqual([["trainer"]]);
  expect(canVisit(rows[0]!,"Coach")).toBe(true);
  expect(all.filter(t=>canVisit(rows[0]!,t))).toEqual([]);
  expect(selectDeskBranch(rows,"a","Coach")).toBeUndefined();
  expect(groupGrants([trainer])).toEqual([]);
});
