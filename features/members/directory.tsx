"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Plus, Upload, RefreshCw } from "lucide-react";
import { Button, Modal, DataTable, Feedback } from "@/components/ui/primitives";
import { MemberForm, type Dialog } from "./forms";
import { branches, list, message, request, type Branch } from "./client";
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
  const [locations, setLocations] = useState<Branch[]>();
  const [branch, setBranch] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    branches()
      .then((rows) => {
        if (active) {
          setLocations(rows);
          setBranch(rows[0]?.id ?? "");
        }
      })
      .catch(() => {
        if (active) setLocations([]);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <div className="shell members-shell">
      <header className="row flex-wrap">
        <strong>GYMOS</strong>
        {locations?.some((r) => r.leads) && (
          <Link className="btn" href="/desk/leads">
            Leads
          </Link>
        )}
        {locations?.some((r) => r.website) && (
          <Link className="btn" href="/desk/website">
            Website
          </Link>
        )}
        <Link className="btn" href="/desk/memberships">
          Memberships
        </Link>
        <Link className="btn" href="/desk/finance">
          Finance
        </Link>
        <Link className="btn" href="/desk/attendance">
          Attendance
        </Link>
        {locations?.some((r) => r.reports) && (
          <>
            <Link className="btn" href="/desk/overview">Overview</Link>
            <Link className="btn" href="/desk/reports">
              Reports
            </Link>
          </>
        )}
        <Link className="btn" href="/login">
          <ArrowLeft />
          Account
        </Link>
      </header>
      <main>
        {!locations ? (
          <Feedback state="Loading" />
        ) : branch ? (
          <DirectoryView
            key={branch}
            branch={branch}
            locations={locations}
            select={setBranch}
          />
        ) : (
          <Feedback state="Forbidden">
            <p>Sign in with an active gym staff account and trial.</p>
            <Link className="btn primary" href="/login">
              Sign in
            </Link>
            <Button onClick={() => setAttempt(attempt + 1)}>Retry</Button>
          </Feedback>
        )}
      </main>
    </div>
  );
}

function DirectoryView({
  branch,
  locations,
  select,
}: {
  branch: string;
  locations: Branch[];
  select: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState({ query: "", status: "active" });
  const [pages, setPages] = useState<string[]>([]);
  const [data, setData] = useState<Directory>();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [retry, setRetry] = useState(0);
  const [format, setFormat] = useState("csv");
  const [downloading, setDownloading] = useState(false);
  const [dialog, setDialog] = useState<{ op: Dialog; member?: Member }>();
  const after = pages.at(-1);
  function reload() {
    setError("");
    setData(undefined);
    setRetry((v) => v + 1);
  }
  useEffect(() => {
    let active = true;
    list(branch, { ...filter, after })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [branch, filter, after, retry]);
  async function download() {
    setDownloading(true);
    setNote("");
    try {
      const response = await request(branch, {
        op: "export",
        format,
        ...filter,
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = "members." + format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch (e) {
      setNote(message(e));
    } finally {
      setDownloading(false);
    }
  }
  function update(query: string, status: string) {
    setFilter({ query, status });
    setPages([]);
    setNote("");
    reload();
  }
  const full = data && data.used >= data.cap;
  return (
    <>
      <div className="directory-head">
        <div>
          <h1>Members</h1>
          <label>
            Branch{" "}
            <select value={branch} onChange={(e) => select(e.target.value)}>
              {locations.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code}
                </option>
              ))}
            </select>
          </label>
        </div>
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
            <Button onClick={reload}>Retry</Button>
          </Feedback>
        ) : !data ? (
          <Feedback state="Loading" />
        ) : (
          <>
            {data.rows.length ? (
              <DataTable
                label="Members"
                headers={["Number", "Member", "Phone", "Status", "Actions"]}
                rows={data.rows.map((m) => [
                  m.member_no,
                  m.name,
                  m.phone,
                  <span key="status" className="badge capitalize">
                    {m.status}
                  </span>,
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
                  {filter.query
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
                    setPages(pages.slice(0, -1));
                    reload();
                  }}
                >
                  Previous
                </Button>
                Page {pages.length + 1}
                <Button
                  disabled={!data.next}
                  onClick={() => {
                    setPages([...pages, data.next!]);
                    reload();
                  }}
                >
                  Next
                </Button>
              </div>
            )}
            {data.transfer && (
              <div className="toolbar transfer">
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
                  All matching records, up to 1,000. Export an empty result for
                  a template.
                </small>
              </div>
            )}
          </>
        )}
      </section>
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
