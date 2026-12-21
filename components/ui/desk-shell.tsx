"use client";
import { useEffect, useState, type ComponentType } from "react";
import Link from "next/link";
import { Button, Feedback } from "./primitives";
import "./desk.css";
type Branch = {
  id: string;
  code: string;
  directory: boolean;
  role: string;
  reports: boolean;
  website: boolean;
  leads: boolean;
};
export function DeskShell({
  title,
  Workspace,
}: {
  title:
    | "Overview"
    | "Staff"
    | "Settings"
    | "Memberships"
    | "Finance"
    | "Attendance"
    | "Reports"
    | "Website"
    | "Leads"
    | "Subscription";
  Workspace: ComponentType<{ branch: string }>;
}) {
  const [branches, setBranches] = useState<Branch[]>();
  const [branch, setBranch] = useState("");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ action: "session" }),
    })
      .then((r) => r.json())
      .then((session) => {
        if (!active) return;
        const rows: Branch[] = (session.grants ?? []).filter((r: Branch) =>
          title === "Subscription"
            ? r.role === "owner"
            : r.directory &&
              (title !== "Leads" || r.leads) &&
              (title !== "Website" || r.website) &&
              (!["Overview", "Reports"].includes(title) || r.reports) &&
              (title !== "Settings" || r.role === "owner") &&
              (title !== "Staff" || ["owner", "manager"].includes(r.role)),
        );
        setBranches([...new Map(rows.map((r) => [r.id, r])).values()]);
        setBranch(rows[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setBranches([]);
      });
    return () => {
      active = false;
    };
  }, [title]);
  return (
    <div className="shell contracts" data-theme={dark ? "dark" : "light"}>
      <header className="row">
        <strong>GYMOS</strong>
        <Link className="btn" href="/desk/members">
          Members
        </Link>
        {title !== "Attendance" && (
          <Link className="btn" href="/desk/attendance">
            Attendance
          </Link>
        )}
        {title !== "Finance" && (
          <Link className="btn" href="/desk/finance">
            Finance
          </Link>
        )}
        {title !== "Memberships" && (
          <Link className="btn" href="/desk/memberships">
            Memberships
          </Link>
        )}
        {title !== "Leads" && branches?.some((r) => r.leads) && (
          <Link className="btn" href="/desk/leads">
            Leads
          </Link>
        )}
        {title !== "Website" && branches?.some((r) => r.website) && (
          <Link className="btn" href="/desk/website">
            Website
          </Link>
        )}
        {title !== "Overview" && branches?.some((r) => r.reports) && (
          <Link className="btn" href="/desk/overview">Overview</Link>
        )}
        {title !== "Staff" && branches?.some((r) => ["owner", "manager"].includes(r.role)) && (
          <Link className="btn" href="/desk/staff">Staff</Link>
        )}
        {title !== "Settings" && branches?.some((r) => r.role === "owner") && (
          <Link className="btn" href="/desk/settings">Settings</Link>
        )}
        {title !== "Reports" && branches?.some((r) => r.reports) && (
          <Link className="btn" href="/desk/reports">
            Reports
          </Link>
        )}
        <Link className="btn" href="/login">
          Account
        </Link>
        <Button onClick={() => setDark(!dark)}>
          {dark ? "Light" : "Dark"}
        </Button>
      </header>
      <main>
        <div className="row flex-wrap">
          <h1>{title}</h1>
          {branches?.length ? (
            <select
              aria-label="Branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            >
              {branches.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {!branches ? (
          <Feedback state="Loading" />
        ) : branch ? (
          <Workspace key={branch} branch={branch} />
        ) : (
          <Feedback state="Forbidden">
            <Link className="btn primary" href="/login">
              Sign in
            </Link>
            <Button onClick={() => location.reload()}>Retry</Button>
          </Feedback>
        )}
      </main>
    </div>
  );
}
