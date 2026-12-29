"use client";
import { useWorkspaceHistory } from "@/components/ui/workspace-history";
import type { DeskBranch } from "@/components/ui/desk-access";
import { DeskShell } from "@/components/ui/desk-shell";
import { useEffect, useRef, useState } from "react";
import { Download, Plus, Upload, RefreshCw } from "lucide-react";
import { Button, Modal, DataTable, Feedback } from "@/components/ui/primitives";
import { MemberForm, type Dialog } from "./forms";
import { list, message, request } from "./client";
import type { Directory, Member } from "./schema";
import "./directory.css";

const titles = {
  create: "Add member",
  edit: "Edit member",
  archive: "Archive member",
  restore: "Restore member",
  import: "Import members",
};
export default function Members() {
  return <DeskShell title="Members" Workspace={DirectoryView} />;
}

const rupees = (value?: number) =>
  value === undefined
    ? "Unavailable"
    : (value / 100).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      });
function DirectoryView({
  branch,
  access,
}: {
  branch: string;
  access: DeskBranch;
}) {
  const owner = access.roles.includes("owner");
  const route = useWorkspaceHistory();
  const scoped = route.params.get("branch") === branch;
  function choice(key: string, choices: string[], fallback: string) {
    const value = scoped ? route.params.get(key) : null;
    return value && choices.includes(value) ? value : fallback;
  }
  const [options, choose] = useState(() => {
    const filter = owner ? choice("filter", ["eligible","ending","expired","dues","visited","ready"], "all") : "all";
    const sort = owner ? choice("sort", ["number","name","end","dues"], filter === "dues" ? "dues" : "number") : "number";
    return {filter, sort};
  });
  const view = owner ? options : undefined;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState({
    query: "",
    status: choice("status", ["active","archived","all"], options.filter === "dues" ? "all" : "active"),
  });
  const [pages, setPages] = useState<string[]>([]);
  const [data, setData] = useState<Directory>();
  const detail = owner && scoped ? data?.rows.find(m => m.id === route.params.get("member")) : undefined;
  function show(member?: Member) {
    if (member) route.update({branch, member:member.id}, false, "member");
    else route.close("member", {member:undefined});
  }
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [retry, setRetry] = useState(0);
  const [format, setFormat] = useState("csv");
  const [downloading, setDownloading] = useState(false);
  const [dialog, setDialog] = useState<{ op: Dialog; member?: Member }>();
  const moveFocus = useRef(false);
  const matches = useRef<HTMLDivElement>(null);
  const transfer = useRef<AbortController | null>(null);
  useEffect(() => {
    if (data && moveFocus.current) {
      matches.current?.focus();
      moveFocus.current = false;
    }
  }, [data]);
  const after = pages.at(-1);
  function reload() {
    setError("");
    setData(undefined);
    setRetry((v) => v + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    list(branch, { ...filter, after, owner: view }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e));
      });
    return () => {
      controller.abort();
      transfer.current?.abort();
    };
  }, [branch, filter, after, retry, view]);
  async function download() {
    const controller = new AbortController();
    transfer.current = controller;
    setDownloading(true);
    setNote("");
    try {
      const response = await request(
        branch,
        {
          op: "export",
          format,
          owner: view,
          ...filter,
        },
        controller.signal,
      );
      const file = await response.blob();
      if (controller.signal.aborted) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = "members." + format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch (e) {
      if (!controller.signal.aborted) setNote(message(e));
    } finally {
      setDownloading(false);
    }
  }
  function update(query: string, status: string, next = options) {
    route.update({branch, status, filter: owner ? next.filter : undefined,
      sort: owner ? next.sort : undefined, member: undefined}, true);
    setFilter({ query, status });
    setPages([]);
    setNote("");
    reload();
  }
  function refine(next: typeof options) {
    choose(next);
    update(search, filter.status, next);
  }
  function reset() {
    choose({ filter: "all", sort: "number" });
    setSearch("");
    update("", "active", {filter:"all",sort:"number"});
  }
  const full = data && data.used >= data.cap;
  return (
    <>
      <div className="directory-head" ref={matches} tabIndex={-1}>
        {owner && data && (
          <div role="status">
            <strong>{data.total} matching</strong>
            <small>
              {access.code} · {data.today} · {data.zone}
            </small>
          </div>
        )}
        {data && (
          <div>
            <strong>
              {data.used} / {data.cap}
            </strong>{" "}
            active across the gym
            <progress
              aria-label="Member capacity"
              max={data.cap}
              value={data.used}
            />
            {full && (
              <small>
                Limit reached. Archive an inactive record to free a slot.
              </small>
            )}
          </div>
        )}
      </div>
      <section className="panel">
        <div className="toolbar">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update(search, filter.status);
            }}
          >
            <input
              type="search"
              aria-label="Find members"
              placeholder="Name, phone or number"
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="submit">Search</Button>
          </form>
          <select
            aria-label="Status"
            value={filter.status}
            onChange={(e) => update(search, e.target.value)}
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </select>
          {owner && (
            <>
              <select
                aria-label="Filter members"
                value={options.filter}
                onChange={(e) => refine({ ...options, filter: e.target.value })}
              >
                <option value="all">All plans</option>
                <option value="eligible">Eligible</option>
                <option value="ending">Ends in 7 days</option>
                <option value="expired">Expired</option>
                <option value="dues">Dues pending</option>
                <option value="visited">Checked in today</option>
                <option value="ready">Awaiting check-in</option>
              </select>
              <select
                aria-label="Sort by"
                value={options.sort}
                onChange={(e) => refine({ ...options, sort: e.target.value })}
              >
                <option value="number">Member ID</option>
                <option value="name">Name</option>
                <option value="end">Plan end</option>
                <option value="dues">Highest dues</option>
              </select>
              <Button onClick={reset}>Reset</Button>
            </>
          )}
          <Button
            className="icon"
            aria-label="Refresh directory"
            onClick={reload}
          >
            <RefreshCw />
          </Button>
          {data && (
            <Button
              disabled={full}
              className="primary"
              onClick={() => setDialog({ op: "create" })}
            >
              <Plus />
              Add member
            </Button>
          )}
        </div>
        {owner && data?.transfer && (
          <a className="member-template" href="#member-transfer">
            Import or export
          </a>
        )}
        {note && <p role="status">{note}</p>}
        {filter.query && (
          <p>
            Results for “{filter.query}”{" "}
            <Button
              className="link"
              onClick={() => {
                setSearch("");
                update("", filter.status);
              }}
            >
              Clear search
            </Button>
          </p>
        )}
        {error ? (
          <Feedback state="Error">
            <p>{error}</p>
            <Button
              onClick={() => {
                setPages([]);
                reload();
              }}
            >
              Retry
            </Button>
          </Feedback>
        ) : !data ? (
          <Feedback state="Loading" />
        ) : (
          <>
            {data.rows.length ? (
              <DataTable
                label="Members"
                headers={
                  owner
                    ? ["Member", "Plan ends", "Today", "Balance", "Actions"]
                    : ["Number", "Member", "Phone", "Status", "Actions"]
                }
                rows={data.rows.map((m) => [
                  ...(owner
                    ? [
                        <button
                          type="button"
                          className="member-open"
                          key="person"
                          onClick={() => show(m)}
                        >
                          {m.name}
                          <small>
                            {m.member_no} · {m.status}
                          </small>
                        </button>,
                        <span key="period">
                          {m.last_day ?? "—"}
                          <small>{m.phase ?? "No committed plan"}</small>
                        </span>,
                        m.visits
                          ? m.visits + " check-in" + (m.visits === 1 ? "" : "s")
                          : "No visits",
                        rupees(m.due),
                      ]
                    : [
                        m.member_no,
                        m.name,
                        m.phone,
                        <span key="status" className="badge capitalize">
                          {m.status}
                        </span>,
                      ]),
                  <div className="actions" key="actions">
                    {m.status === "active" ? (
                      <>
                        <Button
                          className="link"
                          onClick={() => setDialog({ op: "edit", member: m })}
                        >
                          Edit
                        </Button>
                        <Button
                          onClick={() =>
                            setDialog({ op: "archive", member: m })
                          }
                        >
                          Archive
                        </Button>
                      </>
                    ) : (
                      <Button
                        disabled={full}
                        onClick={() => setDialog({ op: "restore", member: m })}
                      >
                        Restore
                      </Button>
                    )}
                  </div>,
                ])}
              />
            ) : (
              <Feedback state="Empty">
                <p>
                  {owner
                    ? "No matching members. Change the search or reset filters."
                    : filter.query
                      ? "Try another name or number."
                      : filter.status === "all"
                        ? "No records in this branch."
                        : "No " + filter.status + " records in this branch."}
                </p>
              </Feedback>
            )}
            {(pages.length > 0 || data.next) && (
              <div className="row">
                <Button
                  disabled={!pages.length}
                  onClick={() => {
                    moveFocus.current = true;
                    setPages(pages.slice(0, -1));
                    reload();
                  }}
                >
                  Previous
                </Button>
                Page {pages.length + 1}
                {data.total ? " of " + Math.ceil(data.total / 25) : ""}
                <Button
                  disabled={!data.next}
                  onClick={() => {
                    moveFocus.current = true;
                    setPages([...pages, data.next!]);
                    reload();
                  }}
                >
                  Next
                </Button>
              </div>
            )}
            {data.transfer && (
              <div
                className="toolbar transfer"
                id="member-transfer"
                tabIndex={-1}
              >
                <Button onClick={() => setDialog({ op: "import" })}>
                  <Upload />
                  Import
                </Button>
                <select
                  aria-label="Export format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  <option value="csv">CSV</option>
                  <option value="xlsx">XLSX</option>
                </select>
                <Button disabled={downloading} onClick={download}>
                  <Download />
                  Export results
                </Button>
                <small>
                  All matching records, up to 1,000. Includes phone numbers.
                  Keep downloads private.
                  <a
                    className="member-template"
                    href="data:text/csv;charset=utf-8,member_no%2Cname%2Cphone%2Cstatus%0D%0A"
                    download="members-template.csv"
                  >
                    CSV template
                  </a>
                </small>
              </div>
            )}
          </>
        )}
      </section>
      {owner && detail && (
        <Modal title="Member details" close={() => show(undefined)}>
          <h3 className="member-name">{detail.name}</h3>
          <p>
            {detail.member_no} · {detail.status} · {access.code}
          </p>
          <dl className="member-facts">
            <dt>Phone</dt>
            <dd>{detail.phone}</dd>
            <dt>Plan</dt>
            <dd>
              {detail.plan ?? "—"} · {detail.phase ?? "No committed plan"}
            </dd>
            <dt>Last valid day</dt>
            <dd>{detail.last_day ?? "—"}</dd>
            <dt>Check-ins today</dt>
            <dd>{detail.visits}</dd>
            <dt>Outstanding dues</dt>
            <dd>{rupees(detail.due)}</dd>
          </dl>
          <p>
            {data?.today} · {data?.zone}
          </p>
          <Button
            className="primary"
            disabled={detail.status === "archived" && full}
            onClick={() => {
              show(undefined);
              setDialog({
                op: detail.status === "active" ? "edit" : "restore",
                member: detail,
              });
            }}
          >
            {detail.status === "active" ? "Edit member" : "Restore member"}
          </Button>
        </Modal>
      )}
      {dialog && (
        <Modal title={titles[dialog.op]} close={() => setDialog(undefined)}>
          <MemberForm
            {...dialog}
            branch={branch}
            done={(text) => {
              setNote(text);
              setDialog(undefined);
              setPages([]);
              reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}
