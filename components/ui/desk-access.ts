import { z } from "zod";

const grant = z.object({
  id: z.uuid(),
  code: z.string(),
  role: z.string(),
  directory: z.boolean(),
  reports: z.boolean(),
  website: z.boolean(),
  leads: z.boolean(),
});

export const deskSession = z.object({
  state: z.literal("gym"),
  grants: z.array(grant),
});

export type DeskBranch = Omit<z.infer<typeof grant>, "role"> & {
  roles: string[];
};

export const primary = [
  "Overview", "Members", "Memberships", "Attendance", "Finance", "Reports",
] as const;
export const secondary = [
  "Leads", "Website", "Staff", "Settings", "Subscription", "Email", "Support",
] as const;
export type Destination = "Coach" | "Front desk" | (typeof primary)[number] | (typeof secondary)[number];

// These are navigation hints. The API independently checks every operation.
export function groupGrants(grants: z.infer<typeof grant>[], coach = false) {
  const branches = new Map<string, DeskBranch>();
  for (const { role, ...g } of grants) {
    if (coach && role !== "trainer") continue;
    const branch = branches.get(g.id);
    if (!branch) {
      branches.set(g.id, { ...g, roles: [role] });
      continue;
    }
    if (!branch.roles.includes(role)) branch.roles.push(role);
    branch.directory ||= g.directory;
    branch.reports ||= g.reports;
    branch.website ||= g.website;
    branch.leads ||= g.leads;
  }
  return [...branches.values()].filter(b => coach || b.roles.includes("owner") ||
    (b.directory && b.roles.some(r => r === "manager" || r === "reception")));
}

export function canVisit(branch: DeskBranch, title: Destination) {
  if (title === "Coach") return branch.roles.includes("trainer");
  const owner = branch.roles.includes("owner");
  if (title === "Subscription" || title === "Support" || title === "Email") return owner;
  if (!branch.directory) return false;
  switch (title) {
    case "Front desk": return branch.roles.includes("reception");
    case "Overview": return branch.roles.includes("reception") || (branch.reports && (owner || branch.roles.includes("manager")));
    case "Reports": return branch.reports && (owner || branch.roles.includes("manager"));
    case "Staff": return owner || branch.roles.includes("manager");
    case "Settings": return owner;
    case "Website": return branch.website;
    case "Leads": return branch.leads;
    default: return true;
  }
}

export function selectDeskBranch(branches: DeskBranch[], saved: string | null, title: Destination) {
  if (saved) return branches.find(b => b.id === saved);
  return branches.find(b => canVisit(b, title)) ?? branches[0];
}
