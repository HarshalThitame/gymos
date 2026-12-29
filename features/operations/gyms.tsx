import { useWorkspaceHistory } from "@/components/ui/workspace-history";
import { useViewState } from "./view-state";
import { History } from "./records";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  CirclePause,
  Timer,
  RefreshCw,
  Ellipsis,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { ActionMenu } from "@/components/management/shell";
import {
  ConfirmationDialog,
  DataUnavailable,
  DetailDrawer,
  EmptyState,
  ErrorState,
  FilterControls,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  SearchInput,
  StatusBadge,
  Toast,
} from "@/components/management/controls";
import { AccessDenied, operationsRequest } from "./request";
import type { GymFilter } from "./platform";
import "./gyms.css";

type Gym = {
  id: string;
  slug: string;
  name: string | null;
  active: boolean;
  revision: number;
  created_at: string;
  status: string | null;
  trial: boolean;
  trial_end: string | null;
  paid_until: string | null;
  code: string | null;
  cycle: string | null;
};
type Directory = {
  counts: { total: number; enabled: number; suspended: number; trials: number };
  matched: number;
  rows: Gym[];
};
type Details = {
  gym: Gym | null;
  owners: string[];
  branches: number;
  members: number;
  history: {
    created_at: string;
    action: string;
    reason: string;
    actor: string;
  }[];
};
type Denied = () => void;
const labels = (s: string | null) =>
  s ? (
    s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ")
  ) : (
    <DataUnavailable />
  );
const date = (iso: string | null, time = false) =>
  iso ? (
    new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      ...(time ? { timeStyle: "short" } : {}),
    })
  ) : (
    <DataUnavailable />
  );
const subscription = (g: Gym) =>
  g.status === "trialing"
    ? g.trial
      ? "Active trial"
      : "Trial ended"
    : labels(g.status);
const validity = (g: Gym) =>
  g.status === "trialing"
    ? g.trial_end
    : (g.paid_until ?? (g.status === "expired" ? g.trial_end : null));
const badge = (g: Gym) => (
  <StatusBadge tone={g.active ? "positive" : "critical"}>
    {g.active ? "Enabled" : "Suspended"}
  </StatusBadge>
);
const action = (g: Gym) => (g.active ? "Suspend access" : "Restore access");

function useRead<T>(command: object, denied: Denied, delay = 0) {
  const [version, reload] = useState(0);
  const key = JSON.stringify([command, version]);
  const [response, set] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const timer = setTimeout(async () => {
      const deadline = setTimeout(() => {
        if (signal.aborted) return;
        controller.abort();
        set({ key, error: "The request timed out." });
      }, 20000);
      try {
        const data = await operationsRequest<T>(JSON.parse(key)[0], signal);
        if (!signal.aborted) set({ key, data });
      } catch (e) {
        if (signal.aborted) return;
        if (e instanceof AccessDenied) denied();
        else
          set({
            key,
            error: e instanceof Error ? e.message : "Unable to load gyms.",
          });
      } finally {
        clearTimeout(deadline);
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, delay, denied]);
  const current = response?.key === key ? response : undefined;
  function refresh() {
    reload((v) => v + 1);
  }
  return {
    data: current?.data,
    refresh,
    loading: !current,
    feedback: !current ? (
      <div className="gd-loading">
        <LoadingSkeleton />
      </div>
    ) : current.error ? (
      <ErrorState>
        {current.error}{" "}
        <button className="btn" onClick={refresh}>
          Retry
        </button>
      </ErrorState>
    ) : null,
  };
}

function GymDetails({
  id,
  denied,
  close,
  confirm,
}: {
  id: string;
  denied: Denied;
  close: () => void;
  confirm: (g: Gym) => void;
}) {
  const [expanded, expand] = useState(false);
  const { data, feedback } = useRead<Details>(
    { op: "gymDetail", tab: "gyms", id },
    denied,
  );
  const g = data?.gym;
  return (
    <div className={expanded ? "gd-expanded" : ""}>
      <DetailDrawer title="Gym details" close={close}>
        {feedback}
        {data && !g && (
          <EmptyState>
            Gym unavailable. Close and refresh the directory.
          </EmptyState>
        )}
        {g && data && (
          <>
            <div className="gd-identity">
              <span className="mg-tile">
                <Building2 />
              </span>
              <div>
                <h3>{g.name ?? g.slug}</h3>
                <p>{g.slug}</p>
              </div>
              {badge(g)}
            </div>
            <div className="gd-tools">
              <button
                className="btn gd-expand"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
                {expanded ? "Compact view" : "Full details"}
              </button>
              <button className="btn" onClick={() => confirm(g)}>
                {action(g)}
              </button>
            </div>
            <div className="gd-sections">
              <section>
                <h3>Gym overview</h3>
                <dl>
                  <dt>Gym name</dt>
                  <dd>{g.name ?? <DataUnavailable />}</dd>
                  <dt>Registered · IST</dt>
                  <dd>{date(g.created_at, true)}</dd>
                  <dt>Gym ID</dt>
                  <dd>{g.id}</dd>
                </dl>
              </section>
              <section>
                <h3>Owner contact</h3>
                <p className="mg-note">
                  Verified emails · up to 10 active owners
                </p>
                {data.owners.length ? (
                  data.owners.map((email) => <p key={email}>{email}</p>)
                ) : (
                  <DataUnavailable />
                )}
              </section>
              <section>
                <h3>Current subscription</h3>
                <dl>
                  <dt>Plan</dt>
                  <dd>{labels(g.code)}</dd>
                  <dt>Status</dt>
                  <dd>{subscription(g)}</dd>
                  <dt>Billing cycle</dt>
                  <dd>{labels(g.cycle)}</dd>
                  <dt>
                    {g.status === "trialing" ? "Trial ends" : "Valid until"} ·
                    IST
                  </dt>
                  <dd>{date(validity(g), true)}</dd>
                </dl>
              </section>
              <section>
                <h3>Platform usage</h3>
                <dl>
                  <dt>Active members</dt>
                  <dd>{data.members}</dd>
                  <dt>Active branches</dt>
                  <dd>{data.branches}</dd>
                </dl>
              </section>
              <section className="gd-history">
                <h3>Access history</h3>
                <History key={id} id={id} kind="gym" denied={denied} />
                <p className="mg-note">Latest 10 changes · IST</p>
                {data.history.length ? (
                  data.history.map((entry, i) => (
                    <div key={i}>
                      <strong>
                        {entry.action === "tenants.restore"
                          ? "Restored"
                          : "Suspended"}
                      </strong>{" "}
                      · {date(entry.created_at, true)}
                      <p>{entry.reason}</p>
                      <p className="mg-note">Operator {entry.actor}</p>
                    </div>
                  ))
                ) : (
                  <p>No access changes recorded.</p>
                )}
              </section>
            </div>
          </>
        )}
      </DetailDrawer>
    </div>
  );
}

function ChangeAccess({
  gym,
  denied,
  close,
  saved,
  refresh,
}: {
  gym: Gym;
  denied: Denied;
  close: () => void;
  saved: () => void;
  refresh: () => void;
}) {
  const [reason, edit] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, fail] = useState("");
  const lock = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || reason.trim().length < 5 || error) return;
    lock.current = true;
    setSaving(true);
    try {
      await operationsRequest(
        {
          op: "status",
          tab: "tenants",
          id: gym.id,
          revision: gym.revision,
          active: !gym.active,
          reason: reason.trim(),
        },
        AbortSignal.timeout(20000),
      );
      saved();
    } catch (e) {
      if (e instanceof AccessDenied) return denied();
      fail(e instanceof Error ? e.message : "Unable to confirm this change.");
      setSaving(false);
    }
  }
  return (
    <div
      onKeyDownCapture={(e) => {
        if (saving && e.key === "Escape") e.preventDefault();
      }}
    >
      <ConfirmationDialog
        title={action(gym)}
        close={() => {
          if (!saving) close();
        }}
      >
        <div className="gd-confirm">
          <strong>{gym.name ?? gym.slug}</strong>
          <p>{gym.slug}</p>
        </div>
        <p>
          {gym.active
            ? "This blocks gym access for staff and members."
            : "This re-enables the gym. Subscription validity, plan limits and user permissions still apply."}
        </p>
        <p className="mg-note">
          Billing continues unchanged. This does not cancel a mandate or extend
          a trial.
        </p>
        <form onSubmit={submit}>
          <label>
            Audit reason
            <textarea
              rows={3}
              minLength={5}
              maxLength={200}
              required
              disabled={saving || !!error}
              value={reason}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <p className="mg-note">
            5–200 characters. Do not include personal information.
          </p>
          {error ? (
            <>
              <ErrorState>{error}</ErrorState>
              <button type="button" className="btn" onClick={refresh}>
                Refresh directory
              </button>
            </>
          ) : (
            <div className="gd-tools">
              <button
                className="btn"
                type="button"
                disabled={saving}
                onClick={close}
              >
                Cancel
              </button>
              <button
                className={"btn primary " + (gym.active ? "gd-danger" : "")}
                disabled={saving || reason.trim().length < 5}
              >
                {saving
                  ? "Saving…"
                  : gym.active
                    ? "Confirm suspension"
                    : "Confirm restoration"}
              </button>
            </div>
          )}
        </form>
      </ConfirmationDialog>
    </div>
  );
}

const defaults = {
  search: "",
  access: "all",
  trials: false,
  sort: "newest",
  page: 0,
};
export function GymDirectory({
  initial,
  denied,
}: {
  initial?: GymFilter;
  denied: Denied;
}) {
  const [filters, update] = useViewState("gyms:" + (initial ?? "all"), {
    ...defaults,
    access: initial === "suspended" ? "suspended" : "all",
    trials: initial === "trials",
  });
  const [target, confirm] = useState<Gym>();
  const route = useWorkspaceHistory();
  const id = route.params.get("gym");
  const detail = id && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ? id : undefined;
  function view(gym?: string) {
    if (gym) route.update({gym}, false, "gym");
    else if (detail) route.close("gym", {gym: undefined});
  }
  const [notice, say] = useState("");
  const query = {
    op: "gymDirectory",
    tab: "gyms",
    ...filters,
    search: filters.search.trim(),
  };
  const { data, feedback, loading, refresh } = useRead<Directory>(
    query,
    denied,
    query.search ? 300 : 0,
  );
  const counts = data?.counts;
  const filtered = !!query.search || filters.access !== "all" || filters.trials;
  function change(patch: Partial<typeof defaults>) {
    update((f) => ({ ...f, page: 0, ...patch }));
  }
  function reload() {
    confirm(undefined);
    view(undefined);
    refresh();
  }
  function saved() {
    if (!target) return;
    say(
      target.slug +
        (target.active ? " access suspended." : " access restored.") +
        " Billing unchanged.",
    );
    confirm(undefined);
    view(undefined);
    if (filters.page && data?.rows.length === 1 && filters.access !== "all")
      change({ page: filters.page - 1 });
    else refresh();
  }
  const page = filters.page;
  const list = useRef<HTMLElement>(null);
  function goTo(next: number) {
    change({ page: next });
    list.current?.focus({ preventScroll: true });
    list.current?.scrollIntoView({ block: "start" });
  }
  return (
    <div className="gd">
      <PageHeader title="Gym Directory">
        <button className="btn" disabled={loading} onClick={refresh}>
          <RefreshCw />
          Refresh
        </button>
      </PageHeader>
      {notice && <Toast dismiss={() => say("")}>{notice}</Toast>}
      <div className="mg-cards">
        <MetricCard
          label="Total gyms"
          icon={Building2}
          value={counts?.total ?? (loading ? "…" : null)}
        />
        <MetricCard
          label="Enabled"
          icon={CheckCircle2}
          value={counts?.enabled ?? (loading ? "…" : null)}
        />
        <MetricCard
          label="Active trials"
          icon={Timer}
          value={counts?.trials ?? (loading ? "…" : null)}
        />
        <MetricCard
          label="Suspended"
          icon={CirclePause}
          value={counts?.suspended ?? (loading ? "…" : null)}
        />
      </div>
      <section
        ref={list}
        tabIndex={-1}
        className="mg-panel gd-list"
        aria-label="Gym records"
      >
        <FilterControls title="Directory filters">
          <SearchInput
            label="Search gyms"
            id="gym-search"
            placeholder="Gym name or slug"
            autoComplete="off"
            maxLength={80}
            value={filters.search}
            onChange={(e) => change({ search: e.target.value })}
          />
          <label>
            Access
            <select
              value={filters.access}
              onChange={(e) => change({ access: e.target.value })}
            >
              <option value="all">All access</option>
              <option value="enabled">Enabled</option>
              <option value="suspended">Suspended</option>
            </select>
          </label>
          <label>
            Subscription
            <select
              value={String(filters.trials)}
              onChange={(e) => change({ trials: e.target.value === "true" })}
            >
              <option value="false">All subscriptions</option>
              <option value="true">Active trials</option>
            </select>
          </label>
          <label>
            Sort by
            <select
              value={filters.sort}
              onChange={(e) => change({ sort: e.target.value })}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Gym name</option>
              <option value="slug">Gym slug</option>
            </select>
          </label>
          <button
            className="btn"
            disabled={!filtered && !page && filters.sort === "newest"}
            onClick={() => update(defaults)}
          >
            Reset
          </button>
        </FilterControls>
        {feedback}
        {data && (
          <>
            <div className="gd-meta">
              <p role="status">
                {data.matched} {data.matched === 1 ? "gym" : "gyms"}{" "}
                {filtered ? "matched" : "registered"}
              </p>
              <span>Dates in IST</span>
            </div>
            {!data.rows.length ? (
              <EmptyState>
                {page
                  ? "No gyms on this page."
                  : !counts?.total
                    ? "No gyms registered yet."
                    : "No gyms match these filters."}
              </EmptyState>
            ) : (
              <table aria-label="Gym directory">
                <thead>
                  <tr>
                    {[
                      "Gym",
                      "Plan & cycle",
                      "Access",
                      "Subscription",
                      "Registered",
                      "Actions",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <strong>{g.name ?? g.slug}</strong>
                        <small>{g.name ? g.slug : "Name unavailable"}</small>
                      </td>
                      <td data-label="Plan & cycle">
                        <div>
                          {labels(g.code)}
                          <small>{labels(g.cycle)}</small>
                        </div>
                      </td>
                      <td data-label="Access">{badge(g)}</td>
                      <td data-label="Subscription">
                        <div>
                          {subscription(g)}
                          <small>
                            {validity(g) ? "Until " : "Validity · "}
                            {date(validity(g))}
                          </small>
                        </div>
                      </td>
                      <td data-label="Registered">{date(g.created_at)}</td>
                      <td>
                        <div className="gd-actions">
                          <button className="btn" onClick={() => view(g.id)}>
                            View details
                          </button>
                          <ActionMenu
                            label={"More actions for " + g.slug}
                            trigger={<Ellipsis />}
                          >
                            <button
                              onClick={(e) => {
                                e.currentTarget
                                  .closest(".mg-menu")
                                  ?.querySelector("button")
                                  ?.focus();
                                confirm(g);
                              }}
                            >
                              {action(g)}
                            </button>
                          </ActionMenu>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="gd-pager">
              <button
                className="btn"
                disabled={!page}
                onClick={() => goTo(page - 1)}
              >
                <ChevronLeft />
                Previous
              </button>
              <span>
                Page {page + 1} of {Math.max(1, Math.ceil(data.matched / 20))}
              </span>
              <button
                className="btn"
                disabled={(page + 1) * 20 >= data.matched || page >= 100000}
                onClick={() => goTo(page + 1)}
              >
                Next
                <ChevronRight />
              </button>
            </div>
          </>
        )}
      </section>
      {detail && (
        <GymDetails
          id={detail}
          denied={denied}
          close={() => view(undefined)}
          confirm={confirm}
        />
      )}
      {target && (
        <ChangeAccess
          gym={target}
          denied={denied}
          saved={saved}
          close={() => confirm(undefined)}
          refresh={reload}
        />
      )}
    </div>
  );
}
