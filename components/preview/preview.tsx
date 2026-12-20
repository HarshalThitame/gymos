"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Dumbbell,
  LayoutGrid,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  ScanLine,
  Shapes,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import {
  Button,
  DataTable,
  Feedback,
  Field,
  Modal,
  Reveal,
  states,
} from "../ui/primitives";
import { Chart, Metrics } from "./metrics";

const pages = {
  Overview: LayoutGrid,
  Members: Users,
  Attendance: ScanLine,
  Finance: Wallet,
  Components: Shapes,
};
type Page = keyof typeof pages;
const people = [
  ["Aarav Sharma", "Monthly", "Today", "09:42 AM"],
  ["Priya Patel", "Quarterly", "Today", "09:35 AM"],
  ["Rohan Mehta", "Annual", "Tomorrow", "09:28 AM"],
  ["Sneha Joshi", "Monthly", "In 2 days", "09:12 AM"],
  ["Kabir Singh", "Annual", "In 3 days", "08:58 AM"],
] as const;

function Person({ name, index }: { name: string; index: number }) {
  return (
    <span className="person">
      <span aria-hidden className={"avatar tone" + (index % 4)}>
        {name
          .split(" ")
          .map((w) => w[0])
          .slice(0, 2)
          .join("")}
      </span>
      {name}
    </span>
  );
}

export function Preview() {
  const [page, setPage] = useState<Page>("Overview");
  const [dark, setDark] = useState(false);
  const [compact, setCompact] = useState(false);
  const [modal, setModal] = useState<"menu" | "add" | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<keyof typeof states>("Empty");
  const main = useRef<HTMLElement>(null);
  function navigate(target: Page) {
    setPage(target);
    setModal(null);
    setQuery("");
    requestAnimationFrame(() => {
      main.current?.focus();
      window.scrollTo(0, 0);
    });
  }
  const nav = (
    <nav aria-label="Preview navigation">
      {(Object.keys(pages) as Page[]).map((key) => {
        const Icon = pages[key];
        return (
          <Button
            key={key}
            title={key}
            aria-label={key}
            aria-current={page === key ? "page" : undefined}
            onClick={() => navigate(key)}
          >
            <Icon />
            <span>{key}</span>
          </Button>
        );
      })}
    </nav>
  );
  const records = [
    ...names.map((name) => [name, "Unassigned", "—"]),
    ...people,
  ].filter((row) => row[0]!.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div
      className={"shell" + (compact ? " compact" : "")}
      data-theme={dark ? "dark" : "light"}
    >
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside>
        <div className="wordmark">
          <span className="brand" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span>GYMOS</span>
        </div>
        <div className="club">
          <Dumbbell />
          <div>
            Iron Fitness<small>Pune · Kothrud</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        {nav}
        <div className="user">
          <span className="avatar">RS</span>
          <div>
            Rahul Shah<small>Gym owner</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="row">
          <div className="flex items-center gap-2">
            <Button
              className="icon wide"
              aria-label="Toggle sidebar"
              aria-expanded={!compact}
              onClick={() => setCompact(!compact)}
            >
              <PanelLeft />
            </Button>
            <Button
              className="icon narrow"
              aria-label="Open menu"
              onClick={() => setModal("menu")}
            >
              <Menu />
            </Button>
            <span className="crumb">Workspace</span>
            <ChevronRight className="crumb" />
            {page}
          </div>
          <div className="flex items-center gap-2">
            <span className="preview-tag">Sample data</span>
            <Button
              className="icon"
              aria-label={dark ? "Light theme" : "Dark theme"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>
        <main id="content" tabIndex={-1} ref={main}>
          <div className="row title">
            <div>
              <h1>{page === "Overview" ? "Business overview" : page}</h1>
              <p>
                <CalendarDays />
                14 – 20 December 2026
              </p>
            </div>
            {(page === "Overview" || page === "Members") && (
              <Button
                className="primary"
                onClick={() => {
                  setError("");
                  setModal("add");
                }}
              >
                <Plus />
                Add member
              </Button>
            )}
          </div>
          <Reveal key={page}>
            {page === "Overview" && <Metrics />}
            {(page === "Overview" || page === "Finance") && (
              <div className={page === "Overview" ? "split" : ""}>
                <Chart />
                {page === "Overview" && (
                  <section className="panel renewals">
                    <div className="row">
                      <h2>Upcoming renewals</h2>
                      <Button
                        className="link"
                        onClick={() => navigate("Members")}
                      >
                        View all
                      </Button>
                    </div>
                    {people.map(([name, plan, due], i) => (
                      <div key={name} className="row renewal">
                        <div>
                          <Person name={name} index={i} />
                          <small>{plan}</small>
                        </div>
                        <span className={i < 2 ? "badge urgent" : "badge"}>
                          {due}
                        </span>
                      </div>
                    ))}
                  </section>
                )}
              </div>
            )}
            {(page === "Attendance" || page === "Overview") && (
              <section className="panel records">
                <div className="row">
                  <h2>Recent check-ins</h2>
                  {page === "Overview" && (
                    <Button
                      className="link"
                      onClick={() => navigate("Attendance")}
                    >
                      View all
                    </Button>
                  )}
                </div>
                <DataTable
                  label="Recent check-ins"
                  headers={["Member", "Plan", "Check-in time", "Method"]}
                  rows={people
                    .slice(0, page === "Overview" ? 3 : 5)
                    .map(([name, plan, , time], i) => [
                      <Person key={name} name={name} index={i} />,
                      plan,
                      time,
                      i === 2 ? "Manual" : "QR scan",
                    ])}
                />
              </section>
            )}
            {page === "Members" && (
              <section className="panel records">
                <Field
                  id="search"
                  label="Search members"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {names.length > 0 && (
                  <p role="status">
                    Added {names[0]} to this preview. Refresh to reset.
                  </p>
                )}
                {records.length ? (
                  <DataTable
                    label="Sample members"
                    headers={["Member", "Plan", "Renewal"]}
                    rows={records.map(([name, plan, due], i) => [
                      <Person key={i} name={name!} index={i} />,
                      plan,
                      due,
                    ])}
                  />
                ) : (
                  <Feedback state="Empty">
                    <Button onClick={() => setQuery("")}>Clear search</Button>
                  </Feedback>
                )}
              </section>
            )}
            {page === "Components" && (
              <section className="panel examples">
                <h2>Interface states</h2>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(states) as Array<keyof typeof states>).map(
                    (key) => (
                      <Button
                        key={key}
                        aria-pressed={status === key}
                        onClick={() => setStatus(key)}
                      >
                        {key}
                      </Button>
                    ),
                  )}
                </div>
                <Feedback state={status}>
                  {["Offline", "Error"].includes(status) && (
                    <Button onClick={() => setStatus("Success")}>Retry</Button>
                  )}
                  {status === "Empty" && (
                    <Button onClick={() => navigate("Members")}>
                      Explore members
                    </Button>
                  )}
                </Feedback>
              </section>
            )}
          </Reveal>
        </main>
      </div>
      {modal && (
        <Modal
          title={modal === "menu" ? "GYMOS" : "Add member"}
          drawer={modal === "menu"}
          close={() => setModal(null)}
        >
          {modal === "menu" ? (
            nav
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.elements.namedItem(
                  "name",
                ) as HTMLInputElement;
                const name = input.value.trim();
                if (!name) {
                  setError("Enter a sample name.");
                  input.focus();
                  return;
                }
                setNames([name, ...names]);
                navigate("Members");
              }}
            >
              <p>Use a fictional name. This preview resets on refresh.</p>
              <Field
                name="name"
                label="Member name"
                id="name"
                autoComplete="off"
                maxLength={48}
                error={error}
                onChange={() => setError("")}
              />
              <Button className="primary" type="submit">
                Add to preview
              </Button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
