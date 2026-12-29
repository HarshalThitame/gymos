"use client";
import { useEffect, useState } from "react";
import { CalendarClock, MessagesSquare, RefreshCw, ScanLine, Users } from "lucide-react";
import { Modal } from "@/components/ui/primitives";
import { request } from "../memberships/request";
import type { Desk } from "../memberships/schema";
import type { Dashboard } from "./schema";
import "./manager.css";

type Home = Extract<Dashboard, { view: "owner" | "manager" }>;
type Renewal = Home["rows"][number];
type Cursor = NonNullable<Home["next"]>;
type Props = {
  home: Home;
  leads: boolean;
  date: (day: string) => string;
  money: (value: number) => string;
  refresh: () => void;
  cursors: Cursor[];
  page: (stack: Cursor[]) => void;
};

function Review({ branch, row, close }: { branch: string; row: Renewal; close: () => void }) {
  const [detail, set] = useState<Desk>();
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    request(branch, { op: "list", number: row.member })
      .then(data => { if (active) set(data); })
      .catch(e => { if (active) fail(e instanceof TypeError ? "Check your connection." : e.message); });
    return () => { active = false; };
  }, [branch, row]);
  const period = detail?.periods?.find(p => p.id === row.id);
  return <Modal title={"Renewal · " + row.member} close={close}>
    {error ? <p role="alert">{error}</p> : !detail ? <p role="status">Loading membership…</p> :
      period ? <>
        <h3>{detail.name}</h3>
        <p>{period.terms.code} · {period.status}</p>
        <p>Valid from {period.start_date} through {period.last_day}</p>
      </> : <p>Membership changed. Close and refresh the queue.</p>}
    <a href="/desk/memberships" className="btn primary">Open memberships</a>
  </Modal>;
}

export default function ManagerToday({ home, leads, date, money, refresh, cursors, page }: Props) {
  const [expanded, expand] = useState(false);
  const [selected, select] = useState<Renewal>();
  const { branch, days, metrics: m, today, rows, next } = home;
  const high = Math.max(1, ...days.map(d => d.visits));
  // The endpoint supplies a cursor, not a total. Count only pages reached.
  const count = cursors.length * 20 + rows.length;
  return <div className="owner-today manager-today">
    <div className="ot-row">
      <span>Manager · {date(today)} · {new Date(home.asOf).toLocaleTimeString("en-IN", {hour:"2-digit", minute:"2-digit", timeZone:home.zone})} {home.zone}</span>
      <button className="btn" onClick={refresh}><RefreshCw aria-hidden /> Refresh</button>
    </div>
    <div className="ot-cards">
      <article><div><CalendarClock aria-hidden />Renewals to review</div><strong>{count}{next && "+"}</strong><small>Next 7 days</small></article>
      <article><div><MessagesSquare aria-hidden />Follow-ups due</div><strong>{m.followupsDue ?? "—"}</strong>
        {leads && m.followupsDue !== null ? <a href={`/desk/leads?branch=${branch}&filter=due`}>Review leads</a> : <small>CRM unavailable</small>}</article>
      <article><div><ScanLine aria-hidden />Visits today</div><strong>{days.find(d => d.day === today)?.visits ?? "—"}</strong><a href="/desk/attendance">Attendance</a></article>
      <article><div><Users aria-hidden />Eligible members</div><strong>{m.eligible}</strong><small>Of {m.members} active records</small></article>
    </div>
    <div className="ot-body">
      <section id="renewals" tabIndex={-1}>
        <h2>Renewal queue</h2>
        <small>No consecutive renewal booked · Earliest expiry first</small>
        {rows.length ? rows.slice(0, expanded ? rows.length : 5).map(row => <button className="ot-row ot-item renewal" key={row.id} onClick={() => select(row)}>
          <span><b>{row.member}</b><small>Valid through {date(row.last)}</small></span>
          <span>{row.last === today ? "Ends today" : "Review"} →</span>
        </button>) : <p>No open renewals on this page.</p>}
        {rows.length > 5 && <button className="btn mt-3" aria-expanded={expanded}
          onClick={() => expand(!expanded)}>{expanded ? "Show first 5" : "Show all " + rows.length + " on this page"}</button>}
        {(next || cursors.length > 0) && <div className="ot-actions">
          <button className="btn" disabled={!cursors.length} onClick={() => page(cursors.slice(0,-1))}>Previous page</button>
          Page {cursors.length + 1}
          <button className="btn" disabled={!next} onClick={() => next && page([...cursors,next])}>Next page</button>
        </div>}
      </section>
      <section>
        <div className="ot-row"><h2>Branch visits</h2><b>{m.visits} total</b></div>
        <small>{date(home.from)} – {date(home.to)} · Includes today so far</small>
        <div className="manager-bars">{days.map(d => <div key={d.day}>
          {d.visits}<i style={{height: 110 * d.visits / high}} />
          <small>{new Date(d.day).toLocaleDateString("en-IN",{weekday:"short",timeZone:"UTC"})}</small>
        </div>)}</div>
        <div className="ot-row manager-summary">
          <span><small>7-day net</small><b>{money(m.net)}</b></span>
          <span><small>Renewals</small><b>{m.renewals}</b></span>
          <span><small>Dues now</small><b>{money(m.dues)}</b></span>
        </div>
        <div className="ot-actions">
          <a className="btn" href={`/desk/reports?branch=${branch}&from=${home.from}&to=${home.to}`}>Full reports</a>
          <a className="btn" href="/desk/staff">Staff &amp; hours</a>
        </div>
      </section>
    </div>
    {selected && <Review row={selected} branch={branch} close={() => select(undefined)} />}
  </div>;
}
