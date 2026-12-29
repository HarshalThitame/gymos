"use client";
import { Activity, Dumbbell, FilePenLine, RefreshCw, Users } from "lucide-react";
import { useWorkspaceHistory } from "@/components/ui/workspace-history";
import { useCallback, useEffect, useRef, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Field } from "@/components/ui/primitives";
import {
  AccessLost,
  Unconfirmed,
  Conflict,
  dashboard,
  fitness,
  lastDay,
  problem,
  type Home,
  type Member,
  type History,
  type Exercise,
  type Note,
} from "./client";
import { Plans, Progress } from "./editor";
import "./coach.css";

export default function Coach() {
  return <DeskShell title="Coach" Workspace={Workspace} />;
}

function Workspace({ branch }: { branch: string }) {
  const [version, reload] = useState(0);
  return (
    <Board key={version} branch={branch} refresh={() => reload((v) => v + 1)} />
  );
}
function Board({ branch, refresh }: { branch: string; refresh: () => void }) {
  const [home, setHome] = useState<Home>();
  const [rows, setRows] = useState<Member[]>([]);
  const [query, filter] = useState("");
  const route = useWorkspaceHistory();
  const selected = rows.find(row => row.assignment === route.params.get("assignment"));
  function select(member?: Member) {
    if (member) route.update({assignment: member.assignment, tab: undefined}, false, "coach");
    else route.close("coach", {assignment: undefined, tab: undefined});
  }
  const [error, fail] = useState("");
  const [version, reset] = useState(0);
  const lost = useCallback(
    () => fail("Assignment or access changed. Refresh your roster."),
    [],
  );
  const selectedId = selected?.assignment;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      try {
        const [data, roster] = await Promise.all([
          dashboard(branch, signal),
          fitness<Member[]>(branch, { op: "roster" }, signal),
        ]);
        if (signal.aborted) return;
        setRows(roster);
        setHome(data);
      } catch (e) {
        if (!signal.aborted)
          fail(
            e instanceof AccessLost
              ? "Trainer access unavailable. Check your account."
              : problem(e),
          );
      }
    }
    void read();
    return () => controller.abort();
  }, [branch]);
  useEffect(() => {
    if (!selectedId || error) return;
    const controller = new AbortController();
    let checking = false;
    async function verify() {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const current = await fitness<Member[]>(
          branch,
          { op: "roster" },
          controller.signal,
        );
        if (
          !controller.signal.aborted &&
          !current.some((m) => m.assignment === selectedId)
        )
          fail("Assignment ended. Refresh your roster.");
      } catch {
        if (!controller.signal.aborted)
          fail("Could not confirm access. Refresh your roster.");
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(verify, 20000);
    document.addEventListener("visibilitychange", verify);
    window.addEventListener("focus", verify);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", verify);
      window.removeEventListener("focus", verify);
    };
  }, [branch, selectedId, error]);
  if (error)
    return (
      <section className="panel">
        <p role="alert">{error}</p>
        <Button onClick={refresh}><RefreshCw aria-hidden /> Refresh roster</Button>
        <a className="btn" href="/login">
          Account
        </a>
      </section>
    );
  if (!home) return <p role="status">Loading assignments…</p>;
  const matches = rows.filter((r) =>
    (r.name + " " + r.member)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const m = home.metrics;
  return (
    <div className="coach">
      <div className="coach-line">
        <p>
          Today · {home.today} · {home.zone} · Updated{" "}
          {new Date(home.asOf).toLocaleTimeString("en-IN", {
            timeZone: home.zone,
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
        <Button onClick={refresh}><RefreshCw aria-hidden /> Refresh roster</Button>
      </div>
      <section aria-label="Coaching summary" className="coach-stats">
        {([
          ["Assigned members", m.assigned, Users],
          ["Open drafts", m.drafts, FilePenLine],
          ["Workout starts", m.scheduledWorkouts, Dumbbell],
          ["Members logged", m.workoutDays, Activity],
        ] as const).map(([label, value, Icon], index) => (
          <article className="panel" key={label}>
            <span><Icon aria-hidden />{label}</span>
            <strong>{value}</strong>
            <small>{index < 2 ? "Current" : "Today"}</small>
          </article>
        ))}
      </section>
      <div className="coach-columns">
        <section className="panel">
          <h2>My members</h2>
          <Field
            id="filter"
            label="Name or member number"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          {!rows.length ? (
            <p>No active assignments today.</p>
          ) : !matches.length ? (
            <p>No matches.</p>
          ) : (
            matches.map((r) => (
              <button
                className="coach-row"
                key={r.assignment}
                aria-pressed={r.assignment === selectedId}
                onClick={() => select(r)}
              >
                <b>{r.name}</b>
                <span>
                  {r.member} · Through {lastDay(r.end)}
                </span>
              </button>
            ))
          )}
        </section>
        {selected ? (
          <Detail
            key={selected.assignment + version}
            reload={() => reset((n) => n + 1)}
            branch={branch}
            member={selected}
            home={home}
            update={setHome}
            close={() => {
              select(undefined);
              document.getElementById("filter")?.focus();
            }}
            lost={lost}
          />
        ) : (
          <section className="panel coach-empty">
            <h2>Member workspace</h2>
            <p>
              Choose an assigned member to review plans, log a session or open
              private notes.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

const tabs = ["Workout", "Nutrition", "Progress", "Private notes"] as const;
function Detail({
  branch,
  member,
  home,
  update,
  close,
  lost,
  reload,
}: {
  reload: () => void;
  branch: string;
  member: Member;
  home: Home;
  update: (h: Home) => void;
  close: () => void;
  lost: () => void;
}) {
  const route = useWorkspaceHistory();
  const tab = tabs.find(t => t === route.params.get("tab")) ?? "Workout";
  const [history, setHistory] = useState<History>();
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [notes, setNotes] = useState<Note[]>();
  const [error, fail] = useState("");
  const [notice, tell] = useState("");
  const [busy, wait] = useState(false);
  const [conflict, block] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const active = useRef<AbortController | null>(null);
  const { assignment, member: number } = member;
  useEffect(() => {
    title.current?.focus();
    const c = (active.current = new AbortController());
    Promise.all([
      fitness<History>(
        branch,
        { op: "history", assignment, member: number },
        c.signal,
      ),
      fitness<Exercise[]>(branch, { op: "library" }, c.signal),
    ])
      .then(([h, l]) => {
        if (!c.signal.aborted) {
          setHistory(h);
          setLibrary(l);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          if (e instanceof AccessLost) lost();
          else fail(problem(e));
        }
      });
    return () => c.abort();
  }, [branch, assignment, number, lost]);
  useEffect(() => {
    if (tab !== "Private notes") return;
    const c = new AbortController();
    fitness<Note[]>(
      branch,
      { op: "notes", assignment, member: number },
      c.signal,
    )
      .then((n) => {
        if (!c.signal.aborted) setNotes(n);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          if (e instanceof AccessLost) lost();
          else fail(problem(e));
        }
      });
    return () => c.abort();
  }, [branch, assignment, number, tab, lost]);
  async function save(command: object) {
    const signal = active.current?.signal;
    if (busy || conflict || !signal || signal.aborted) return false;
    wait(true);
    fail("");
    tell("");
    const op = "op" in command ? command.op : null;
    const subject = { assignment, member: number };
    let saved = false;
    try {
      await fitness(
        branch,
        op === "exercise" ? command : { ...subject, ...command },
        signal,
      );
      saved = true;
      if (op === "exercise")
        setLibrary(
          await fitness<Exercise[]>(branch, { op: "library" }, signal),
        );
      else if (op === "note")
        setNotes(
          await fitness<Note[]>(branch, { op: "notes", ...subject }, signal),
        );
      else {
        const [history, summary] = await Promise.all([
          fitness<History>(branch, { op: "history", ...subject }, signal),
          dashboard(branch, signal, home.today),
        ]);
        if (signal.aborted) return false;
        setHistory(history);
        update(summary);
      }
      tell(
        op === "note"
          ? "Private note saved."
          : op === "exercise"
            ? "Exercise added."
            : "publish" in command
              ? command.publish
                ? "Plan published."
                : "Draft saved."
              : "Entry saved.",
      );
      return true;
    } catch (e) {
      if (signal.aborted) return false;
      if (e instanceof AccessLost) lost();
      else if (e instanceof Conflict) {
        block(true);
        fail(e.message);
      } else {
        if (saved || e instanceof TypeError || e instanceof Unconfirmed)
          block(true);
        fail(saved ? "Saved. Reload to verify the latest record." : problem(e));
      }
      return false;
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel coach-detail">
      <div className="coach-line">
        <h2 ref={title} tabIndex={-1}>
          {member.name} · {number}
        </h2>
        <Button disabled={busy} onClick={close}>
          Close member
        </Button>
      </div>
      <p>
        {member.start} through {lastDay(member.end)} ·{" "}
        {history?.visits.length ?? "…"} visits
      </p>
      {error && (
        <div role="alert">
          {error} <Button onClick={reload}>Reload member</Button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {!history && !error && <p role="status">Loading plans…</p>}
      {history && (
        <fieldset disabled={busy || conflict}>
          <div className="coach-tabs">
            {tabs.map((t) => (
              <Button
                key={t}
                aria-pressed={tab === t}
                className={tab === t ? "primary" : ""}
                onClick={() => {
                  if (t !== tab) {
                    route.update({tab: t});
                    setNotes(undefined);
                    fail("");
                    tell("");
                  }
                }}
              >
                {t}
              </Button>
            ))}
          </div>
          {tab === "Private notes" ? (
            <div>
              <h3>Only you can read these notes</h3>
              {!notes ? (
                <p>Loading notes…</p>
              ) : (
                <>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      if (
                        await save({
                          op: "note",
                          body: new FormData(f).get("body"),
                        })
                      )
                        f.reset();
                    }}
                  >
                    <Field
                      label="Private note"
                      name="body"
                      id="private-note"
                      required
                      maxLength={1000}
                      autoComplete="off"
                    />
                    <Button type="submit" className="primary">
                      Save note
                    </Button>
                  </form>
                  {!notes.length && <p>No private notes yet.</p>}
                  {notes.map((n) => (
                    <article key={n.id}>
                      <small>
                        {new Date(n.at).toLocaleString("en-IN", {
                          timeZone: home.zone,
                        })}
                      </small>
                      <p>{n.body}</p>
                    </article>
                  ))}
                </>
              )}
            </div>
          ) : tab === "Progress" ? (
            <Progress
              history={history}
              today={home.today}
              member={member}
              save={save}
            />
          ) : (
            <Plans
              key={tab}
              kind={tab === "Workout" ? "workout" : "nutrition"}
              today={home.today}
              member={member}
              history={history}
              library={library}
              save={save}
            />
          )}
        </fieldset>
      )}
    </section>
  );
}
