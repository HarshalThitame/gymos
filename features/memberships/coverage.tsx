import type { Period } from "./schema";
import { CalendarDays } from "lucide-react";
import "./coverage.css";

export function tail(periods: Period[]) {
  return periods
    .filter((p) => p.status !== "cancelled")
    .sort((a, b) => b.last_day.localeCompare(a.last_day))[0];
}

export function Coverage({ periods }: { periods: Period[] }) {
  const current =
    periods.find((p) => ["active", "frozen"].includes(p.status)) ??
    periods
      .filter((p) => p.status === "scheduled")
      .sort((a, b) => a.start_date.localeCompare(b.start_date))[0] ??
    tail(periods) ??
    periods[0];
  const status = current?.status;
  return (
    <div className="gc-validity" data-valid={status === "active"}>
      <CalendarDays size={21} aria-hidden />
      <div>
        <strong>
          {status === "active"
            ? "Eligible"
            : status
              ? "No entry · " + status
              : "No membership"}
        </strong>
        {current && (
          <div>
            {current.terms.code} ·{" "}
            {status === "frozen"
              ? "Resumes " + current.resumes
              : status === "scheduled"
                ? "Starts " + current.start_date
                : status === "cancelled"
                  ? "Cancelled " + current.cancelled_on
                  : status === "pending"
                    ? "Awaiting payment or approved credit"
                    : (status === "expired" ? "Ended " : "Valid through ") +
                      current.last_day}
          </div>
        )}
      </div>
    </div>
  );
}
