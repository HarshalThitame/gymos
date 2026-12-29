"use client";
import { deskFetch } from "@/components/ui/desk-navigation";
import { Coverage } from "../memberships/coverage";
import type { Desk } from "../memberships/schema";
import { QrCode } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useRef, useCallback } from "react";
import qr from "qrcode-generator";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Field, Feedback } from "@/components/ui/primitives";
import type { Command } from "./schema";

type Visit = {
  id: string;
  number: string;
  name: string;
  in_at: string;
  out_at: string | null;
  method: string;
  stale: boolean;
};
type Board = {
  qr: boolean;
  override: boolean;
  device: string | null;
  visits: Visit[];
};
const stamp = (time: string) =>
  new Date(time).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
async function request(branch: string, command: Command, signal?: AbortSignal) {
  const r = await deskFetch({
    method: "POST",
    signal,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(command.op === "manual"
        ? { "Idempotency-Key": crypto.randomUUID() }
        : {}),
    },
    body: JSON.stringify({ action: "attendance", branch, command }),
  });
  if (!r.ok)
    throw Error(
      r.status === 422
        ? "Membership ineligible. Check validity or freeze status."
        : r.status === 409
          ? "Visit or display already changed. Check the latest list."
          : r.status === 404
            ? "Active member not found."
            : r.status === 429
              ? "Request limit reached. Please wait."
              : "Check your sign-in, branch and display session.",
    );
  return r.json();
}
export default function Attendance() {
  return <DeskShell title="Attendance" Workspace={Workspace} />;
}
function Display({
  branch,
  device,
  stop,
}: {
  branch: string;
  device: string;
  stop: () => void;
}) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: number;
    let expiry: number;
    async function rotate() {
      const start = performance.now();
      try {
        const { token } = await request(branch, { op: "rotate", device });
        if (!active) return;
        const code = qr(0, "M");
        code.addData(token);
        code.make();
        const remaining = 29500 - (performance.now() - start);
        if (remaining < 1000) throw Error();
        clearTimeout(expiry);
        setImage(code.createDataURL(8, 32));
        expiry = window.setTimeout(() => setImage(""), remaining);
        timer = window.setTimeout(rotate, Math.max(500, remaining - 4500));
      } catch {
        if (active) {
          setImage("");
          setFailed(true);
        }
      }
    }
    timer = window.setTimeout(rotate, 0);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [branch, device]);
  return (
    <section className="panel text-center">
      <h2>Scan to check in</h2>
      {image ? (
        <Image
          unoptimized
          width="360"
          height="360"
          className="mx-auto max-w-full h-auto"
          src={image}
          alt="Rotating branch check-in QR code"
        />
      ) : failed ? (
        <p role="alert">
          Display unavailable. Check the connection and display session.
        </p>
      ) : (
        <Feedback state="Loading" />
      )}
      <p>
        Code refreshes every 25 seconds. Ask staff for manual entry if needed.
      </p>
      <Button onClick={stop}>Back to desk</Button>
    </section>
  );
}
export function Workspace({ branch, selected }: { branch: string; selected?: string }) {
  const [reasonText, setReasonText] = useState("");
  const [entryKey, setEntryKey] = useState(0);
  const [review, setReview] = useState<{ number: string; data: Desk }>();
  const reads = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    reads.current = controller;
    return () => controller.abort();
  }, [branch]);
  async function inspect(number: string) {
    setBusy(true);
    setError("");
    setNotice("");
    setReview(undefined);
    try {
      const response = await fetch("/api/access", {
        method: "POST",
        cache: "no-store",
        signal: reads.current?.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "contracts",
          branch,
          command: { op: "list", number },
        }),
      });
      if (!response.ok)
        throw Error(
          response.status === 404
            ? "Active member not found."
            : "Could not verify membership. Check access and retry.",
        );
      setReview({ number, data: await response.json() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const [board, setBoard] = useState<Board>();
  const [filter, setFilter] = useState(selected ?? "");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [display, setDisplay] = useState("");
  const sequence = useRef(0);
  const invalidate = useCallback(() => {
    ++sequence.current;
  }, []);
  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const data = await request(branch, {
        op: "list",
        number: filter || undefined,
      }, reads.current?.signal);
      if (id === sequence.current) setBoard(data);
    } catch {
      if (id === sequence.current) {
        setBoard(undefined);
        setError("Desk unavailable. Check your connection and access.");
      }
    }
  }, [branch, filter]);
  useEffect(() => {
    if (display || busy) return;
    const run = () => {
      if (!document.hidden) void refresh();
    };
    const first = setTimeout(run, 0);
    const interval = setInterval(run, 8000);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", run);
      invalidate();
    };
  }, [refresh, display, busy, invalidate]);
  async function post(command: Command, message: string) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await request(branch, command);
      if (command.op === "provision") setDisplay(result.device);
      if (command.op === "manual") {
        setReasonText("");
        setEntryKey((k) => k + 1);
      }
      setNotice(message);
      setReview(undefined);
      setFilter(selected ?? "");
    } catch (e) {
      setReview(undefined);
      setError(
        e instanceof TypeError
          ? "Connection interrupted. Check visits before retrying."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  const canEnter = !selected || (
    review?.number === selected &&
    review.data.periods?.some(period => period.status === "active") &&
    !board?.visits.some(visit => !visit.out_at)
  );
  if (display)
    return (
      <Display
        device={display}
        branch={branch}
        stop={() => {
          setDisplay("");
          setNotice("");
        }}
      />
    );
  return (
    <>
      {error && (
        <div role="alert">
          {error}{" "}
          <Button
            onClick={() => {
              setError("");
              void refresh();
            }}
          >
            Retry refresh
          </Button>
        </div>
      )}
      {notice && <div role="status">{notice}</div>}
      {!board ? (
        !error && <Feedback state="Loading" />
      ) : (
        <>
          <section className="panel grid gap-4">
            <div className="gc-feature">
              <h2>Manual check-in</h2>
              <span>Eligibility checked at entry</span>
            </div>
            <form
              key={entryKey}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(
                  e.currentTarget,
                  (e.nativeEvent as SubmitEvent).submitter,
                );
                const number = String(data.get("number")).trim().toUpperCase();
                const reason = String(data.get("reason") ?? "").trim();
                if (data.get("intent") === "verify") {
                  void inspect(number);
                  return;
                }
                if (data.get("intent") === "find") {
                  setNotice("");
                  setReview(undefined);
                  setFilter(number);
                  return;
                }
                if (!canEnter || data.get("intent") !== "manual") return;
                void post(
                  { op: "manual", number, reason: reason || undefined },
                  "Checked in · " + number,
                );
              }}
            >
              <Field
                id="number" defaultValue={selected} readOnly={!!selected}
                disabled={busy}
                onChange={() => {
                  setReview(undefined);
                  setReasonText("");
                }}
                name="number"
                label="Member number"
                required
                maxLength={32}
                pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,31}"
              />
              {board.override && (
                <Field
                  id="reason"
                  disabled={busy}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  name="reason"
                  label="Expired override reason (optional)"
                  maxLength={200}
                />
              )}
              <Button
                type="submit"
                name="intent"
                value="verify"
                disabled={busy}
              >
                Check eligibility
              </Button>
              <Button
                type="submit"
                name="intent"
                value="manual"
                disabled={busy || !canEnter}
                className="primary"
              >
                Check in
              </Button>
              {!selected && <Button type="submit" name="intent" value="find" disabled={busy}>
                Find visits
              </Button>}
            </form>
            {review && (
              <div role="status">
                <h3>
                  {review.data.name} · {review.number}
                </h3>
                <Coverage periods={review.data.periods ?? []} />
                <p>
                  Snapshot for {review.data.today}. {board.override && "Only expired memberships can use an authorised override."}
                </p>
              </div>
            )}
            {!selected && <div className="gc-qr">
              <h2 className="flex gap-2 items-center">
                <QrCode aria-hidden size={22} /> QR attendance
              </h2>
              {board.device ? (
                <div className="row flex-wrap">
                  {board.qr && (
                    <Button
                      disabled={busy}
                      onClick={() => setDisplay(board.device!)}
                    >
                      Show QR
                    </Button>
                  )}
                  <Button
                    disabled={busy}
                    onClick={() =>
                      post(
                        { op: "revoke", device: board.device! },
                        "Display revoked",
                      )
                    }
                  >
                    Revoke display
                  </Button>
                </div>
              ) : board.qr ? (
                <Button
                  disabled={busy}
                  onClick={() => post({ op: "provision" }, "Display linked")}
                >
                  Start QR display
                </Button>
              ) : (
                <p>QR display requires Growth or Professional.</p>
              )}
            </div>}
          </section>
          <section className="panel">
            <div className="row flex-wrap">
              <h2>Visits {filter && "· " + filter}</h2>
              {filter && !selected && (
                <Button onClick={() => setFilter("")}>Show all</Button>
              )}
            </div>
            <p>
              Open visits first · Up to 50 results · IST · Refreshes every 8
              seconds
            </p>
            {!board.visits.length && (
              <p>No visits yet. Check eligibility before entry.</p>
            )}
            {board.visits.map((v) => (
              <article key={v.id} className="gc-visit">
                <div>
                  <h3>
                    {v.name} · {v.number}
                  </h3>
                  <p>
                    <span>{v.method}</span> · In {stamp(v.in_at)}{" "}
                    {v.out_at
                      ? " · Out " + stamp(v.out_at)
                      : v.stale
                        ? " · Review overdue visit"
                        : " · Inside"}
                  </p>
                </div>
                {!v.out_at && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      post(
                        { op: "checkout", visit: v.id },
                        "Checked out · " + v.number,
                      )
                    }
                  >
                    Check out {v.number}
                  </Button>
                )}
              </article>
            ))}
          </section>
        </>
      )}
    </>
  );
}
