"use client";
import { Brand } from "@/components/crest";
import { useEffect, useRef, useState, type ComponentType } from "react";
import Link, { useLinkStatus } from "next/link";
import { beginDeskNavigation, deskSessionRead } from "./desk-navigation";
import { LayoutGrid, Users, ScanLine, Wallet, ChartNoAxesCombined, CreditCard, Menu, Moon, Sun } from "lucide-react";
import { Button, Feedback, Modal } from "./primitives";
import {
  canVisit, deskSession, groupGrants, primary, secondary, selectDeskBranch,
  type Destination, type DeskBranch,
} from "./desk-access";
import "./desk.css";

type Title = Destination;
type Access = {
  branches: DeskBranch[];
  current?: DeskBranch;
  status: "ready" | "loading" | "failed" | "denied";
};
const loading: Access = { branches: [], status: "loading" };

const themeKey = "gymcrest.desk.theme";
const icons = [LayoutGrid, Users, CreditCard, ScanLine, Wallet, ChartNoAxesCombined];

function remember(key: string, value: string) {
  try { sessionStorage.setItem(key, value); } catch { /* Storage may be disabled. */ }
}
function saved(key: string) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function PendingLink() {
  const { pending } = useLinkStatus();
  return pending ? <span className="desk-pending" aria-hidden /> : null;
}

export function DeskShell({ title, Workspace }: {
  title: Title;
  Workspace: ComponentType<{ branch: string; access: DeskBranch }>;
}) {
  return <BranchDesk key={title} title={title} Workspace={Workspace} />;
}

function BranchDesk({ title, Workspace }: {
  title: Title;
  Workspace: ComponentType<{ branch: string; access: DeskBranch }>;
}) {
  const coach = title === "Coach";
  const branchKey = coach ? "gymcrest.coach.branch" : "gymcrest.desk.branch";
  const [access, setAccess] = useState<Access>(loading);
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState<string | null>(null);
  const refresh = useRef<(id?: string) => void>(() => {});
  const { current, branches, status } = access;
  const owner = current?.roles.includes("owner");
  const manager = !owner && current?.roles.includes("manager");
  const reception = current && canVisit(current,"Front desk") && (!(owner || manager) || !current.reports || title === "Front desk");
  const dark = theme ? theme === "dark" : !!(owner || manager);

  useEffect(() => {
    let pending: AbortController | undefined;
    let selected = saved(branchKey);
    async function load(id?: string, initial = false) {
      pending?.abort();
      const {controller, response: session} = deskSessionRead(initial);
      pending = controller;
      if (id) selected = id;
      setAccess(loading);
      setMenu(false);
      setTheme(saved(themeKey));
      try {
        const response = await session;
        if (!response) throw Error();
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          setAccess({ branches: [], status: "denied" });
          return;
        }
        if (!response.ok) throw Error();
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (body?.state !== "gym") {
          setAccess({ branches: [], status: "denied" });
          return;
        }
        const rows = groupGrants(deskSession.parse(body).grants, coach);
        const next = selectDeskBranch(rows, selected, title);
        if (next) {
          selected = next.id;
          remember(branchKey, next.id);
        }
        setAccess({ branches: rows, current: next, status: "ready" });
      } catch {
        if (!controller.signal.aborted) setAccess({ branches: [], status: "failed" });
      }
    }
    refresh.current = load;
    const changed = () => { void load(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) changed(); };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("gymos-session");
    channel?.addEventListener("message", changed);
    window.addEventListener("pageshow", restored);
    void load(undefined, true);
    return () => {
      pending?.abort();
      channel?.close();
      window.removeEventListener("pageshow", restored);
    };
  }, [title, branchKey, coach]);

  const more = coach ? [] : secondary.filter(item => current && canVisit(current, item));
  const visible = current && canVisit(current, title);
  return (
    <div className={`shell desk-frame ${title === "Members" ? "members-shell" : "contracts"}${coach || owner || manager || (reception && (title === "Front desk" || title === "Overview")) ? " owner-desk" : ""}`}
      data-theme={dark ? "dark" : "light"}>
      <a className="skip" href="#desk-content">Skip to workspace</a>
      <header className="desk-bar">
        <Brand />
        {!coach && current && current.directory && (
          <nav aria-label="Workspace">
            {primary.map((item, i) => {
              if (!canVisit(current, item)) return null;
              const front = reception && item === "Overview";
              const Icon = icons[i]!;
              const href = front ? "/desk/front-desk" : "/desk/" + item.toLowerCase();
              return <Link key={item} prefetch={false} href={href}
                onNavigate={() => beginDeskNavigation(href, owner ? current.id : undefined)}
                aria-current={title === item || (front && title === "Front desk") ? "page" : undefined}><Icon aria-hidden />{front ? "Front desk" : item}<PendingLink /></Link>;
            })}
          </nav>
        )}
        <div className="desk-tools">
          <Button className="icon" aria-label={dark ? "Light" : "Dark"} onClick={() => {
            const value = dark ? "light" : "dark";
            remember(themeKey, value);
            setTheme(value);
          }}>{dark ? <Sun aria-hidden /> : <Moon aria-hidden />}</Button>
          <Button aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}>
            <Menu aria-hidden />More
          </Button>
        </div>
      </header>
      {menu && <Modal title="More" drawer close={() => setMenu(false)}>
        <nav className="desk-more" aria-label="More destinations">
          {more.map(item => <Link key={item} prefetch={false} href={"/desk/" + item.toLowerCase()}
            onNavigate={() => beginDeskNavigation("/desk/" + item.toLowerCase())}
            aria-current={title === item ? "page" : undefined} onClick={() => setMenu(false)}>{item}</Link>)}
          <Link href="/login" prefetch={false}>Account</Link>
        </nav>
      </Modal>}
      <main id="desk-content" tabIndex={-1}>
        <div className="desk-title">
          <h1>{reception && title === "Overview" ? "Front desk" : manager && title === "Overview" ? "Today" : title}</h1>
          {branches.length > 0 && <label>Branch
            <select aria-label="Branch" value={current?.id ?? ""} onChange={e => refresh.current(e.target.value)}>
              {!current && <option value="" disabled>Choose branch</option>}
              {branches.map(b => <option key={b.id} value={b.id}>{b.code}</option>)}
            </select>
          </label>}
        </div>
        {status === "loading" ? <Feedback state="Loading" /> : visible ? (
          <Workspace key={current.id} branch={current.id} access={current} />
        ) : (
          <Feedback state={status === "failed" ? "Error" : "Forbidden"}>
            <p>{status === "failed" ? "Could not verify your session. Check your connection and retry."
              : branches.length ? "This page is unavailable for the selected branch. Choose another branch or workspace."
              : "Sign in with an authorized gym account."}</p>
            {owner && title !== "Subscription" && <Link className="btn primary" href="/desk/subscription">Subscription</Link>}
            {owner && <Link className="btn" href="/desk/support">Support</Link>}
            <Link className="btn" href="/login">Account</Link>
            <Button onClick={() => refresh.current()}>Retry</Button>
          </Feedback>
        )}
      </main>
    </div>
  );
}
