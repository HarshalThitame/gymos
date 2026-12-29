"use client";

import { Brand, Crest } from "@/components/crest";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Sun,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { pushWorkspace } from "@/components/ui/workspace-history";
import { Modal } from "@/components/ui/primitives";
import "./management.css";

export type Destination<K extends string> = {
  key: K;
  label: string;
  icon: LucideIcon;
  group: string;
  mobile?: boolean;
};
type Navigation<K extends string> = {
  items: readonly Destination<K>[];
  active: K;
  select: (key: K) => void;
};
type Identity = { role: string; initials: string; accountHref: string };

export function ActionMenu({
  label,
  trigger,
  children,
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="mg-menu"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {trigger}
        <ChevronDown aria-hidden />
      </button>
      {open && <div className="mg-menu-content">{children}</div>}
    </div>
  );
}

function NavButton<K extends string>({
  item,
  current,
  select,
}: {
  item: Destination<K>;
  current: boolean;
  select: (key: K) => void;
}) {
  const Icon = item.icon;
  return (
    <button
      title={item.label}
      aria-label={item.label}
      aria-current={current ? "page" : undefined}
      onClick={() => select(item.key)}
    >
      <Icon aria-hidden />
      <span>{item.label}</span>
    </button>
  );
}

export function AppSidebar<K extends string>({
  items,
  active,
  select,
}: Navigation<K>) {
  return (
    <nav className="mg-nav" aria-label="Workspace navigation">
      <div className="mg-brand">
        <Crest />
        <span>GYMCREST</span>
      </div>
      {Array.from(new Set(items.map((i) => i.group))).map((group) => (
        <div key={group} role="group" aria-label={group}>
          <div className="mg-group">{group}</div>
          {items
            .filter((i) => i.group === group)
            .map((item) => (
              <NavButton
                key={item.key}
                item={item}
                current={active === item.key}
                select={select}
              />
            ))}
        </div>
      ))}
    </nav>
  );
}

export function MobileNavigation<K extends string>({
  items,
  active,
  select,
  more,
}: Navigation<K> & { more: () => void }) {
  const links = items.filter((i) => i.mobile).slice(0, 4);
  return (
    <nav className="mg-dock" aria-label="Mobile navigation">
      {links.map((item) => (
        <NavButton
          key={item.key}
          item={item}
          current={active === item.key}
          select={select}
        />
      ))}
      <button
        onClick={more}
        aria-haspopup="dialog"
        data-active={!links.some((i) => i.key === active)}
      >
        <MoreHorizontal aria-hidden />
        More
      </button>
    </nav>
  );
}

export function AppHeader({
  workspace,
  title,
  identity,
  dark,
  toggleTheme,
  compact,
  toggleRail,
  openDrawer,
}: {
  workspace: string;
  title: string;
  identity: Identity;
  dark: boolean;
  compact: boolean;
  toggleTheme: () => void;
  toggleRail: () => void;
  openDrawer: () => void;
}) {
  return (
    <header className="mg-header">
      <div>
        <button
          className="mg-wide"
          aria-label="Toggle sidebar"
          aria-expanded={!compact}
          onClick={toggleRail}
        >
          <PanelLeft />
        </button>
        <button
          className="mg-narrow"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          onClick={openDrawer}
        >
          <PanelLeft />
        </button>
        <div className="mg-crumb" aria-label="Breadcrumb" role="navigation">
          {workspace}
          <ChevronRight aria-hidden />
          <strong>{title}</strong>
        </div>
        <strong className="mg-phone"><Brand /></strong>
      </div>
      <div>
        <button
          aria-label="Dark mode"
          aria-pressed={dark}
          onClick={toggleTheme}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <ActionMenu
          label={identity.initials + " " + identity.role + " profile"}
          trigger={
            <>
              <span className="mg-avatar">{identity.initials}</span>{" "}
              <span className="mg-role">{identity.role}</span>
            </>
          }
        >
          <strong>{identity.role}</strong>
          <Link href={identity.accountHref} scroll={false} onNavigate={event => {
            event.preventDefault();
            pushWorkspace(identity.accountHref, "account");
          }}>Account</Link>
        </ActionMenu>
      </div>
    </header>
  );
}

export function ApplicationShell<K extends string>({
  workspace,
  identity,
  initialDark,
  children,
  ...nav
}: Navigation<K> & {
  workspace: string;
  identity: Identity;
  initialDark: boolean;
  children: ReactNode;
}) {
  const [dark, setDark] = useState(initialDark);
  const [compact, setCompact] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const main = useRef<HTMLElement>(null);
  const active = nav.items.find((i) => i.key === nav.active);
  useEffect(() => {
    const media = matchMedia("(min-width: 1001px)");
    const close = () => setDrawer(false);
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);
  if (!active) return null;
  function select(key: K) {
    setDrawer(false);
    nav.select(key);
    requestAnimationFrame(() => {
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  function toggleTheme() {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      "gymos-theme=" +
      (dark ? "light" : "dark") +
      "; Path=/; Max-Age=31536000; SameSite=Lax" +
      secure;
    setDark(!dark);
  }
  return (
    <div
      className="management"
      data-theme={dark ? "dark" : "light"}
      data-compact={compact}
    >
      <a href="#workspace-content" className="skip">
        Skip to content
      </a>
      <aside>
        <AppSidebar {...nav} select={select} />
      </aside>
      <div className="mg-work">
        <AppHeader
          workspace={workspace}
          title={active.label}
          identity={identity}
          dark={dark}
          toggleTheme={toggleTheme}
          compact={compact}
          toggleRail={() => setCompact(!compact)}
          openDrawer={() => setDrawer(true)}
        />
        <main ref={main} id="workspace-content" tabIndex={-1}>
          {children}
        </main>
        <MobileNavigation
          {...nav}
          select={select}
          more={() => setDrawer(true)}
        />
      </div>
      {drawer && (
        <Modal title="Navigation" drawer close={() => setDrawer(false)}>
          <AppSidebar {...nav} select={select} />
        </Modal>
      )}
    </div>
  );
}
