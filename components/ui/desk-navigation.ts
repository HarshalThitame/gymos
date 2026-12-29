"use client";

function start(body: string) {
  const controller = new AbortController();
  const response = fetch("/api/access", {
    method: "POST",
    cache: "no-store",
    signal: controller.signal,
    headers: { "Content-Type": "application/json" },
    body,
  }).catch(() => null);
  return { controller, response, body };
}

function readSession() {
  return start(JSON.stringify({ action: "session" }));
}

// Only the default reads for a clicked Owner link. Each request still goes
// through the normal session, role, branch and subscription checks on the server.
function initialRead(path: string, branch: string) {
  const list = { op: "list" };
  switch (path) {
    case "/desk/overview":
      return { action: "dashboard", view: "owner", branch };
    case "/desk/members":
      return {
        action: "members",
        branch,
        command: {
          ...list,
          query: "",
          status: "active",
          owner: { filter: "all", sort: "number" },
        },
      };
    case "/desk/attendance":
      return { action: "attendance", branch, command: list };
    case "/desk/memberships":
      return { action: "contracts", branch, command: list };
    case "/desk/finance":
      return { action: "finance", branch, command: list };
    case "/desk/reports":
      return { action: "reports", branch };
  }
}

let transition:
  | {
      path: string;
      session?: ReturnType<typeof start>;
      data?: ReturnType<typeof start>;
      release: () => void;
    }
  | undefined;

export function cancelDeskNavigation() {
  transition?.session?.controller.abort();
  transition?.data?.controller.abort();
  transition?.release();
}

export function beginDeskNavigation(path: string, ownerBranch?: string) {
  cancelDeskNavigation();
  if (location.pathname === path) return;
  const session = readSession();
  const command = ownerBranch && initialRead(path, ownerBranch);
  const data = command ? start(JSON.stringify(command)) : undefined;
  const expiry = window.setTimeout(cancelDeskNavigation, 5000);
  const channel =
    typeof BroadcastChannel === "undefined"
      ? null
      : new BroadcastChannel("gymos-session");
  channel?.addEventListener("message", cancelDeskNavigation);
  window.addEventListener("pagehide", cancelDeskNavigation);
  window.addEventListener("popstate", cancelDeskNavigation);
  transition = {
    path,
    session,
    data,
    release() {
      window.clearTimeout(expiry);
      window.removeEventListener("pagehide", cancelDeskNavigation);
      window.removeEventListener("popstate", cancelDeskNavigation);
      channel?.close();
      transition = undefined;
    },
  };
}

export function deskSessionRead(initial: boolean) {
  if (initial && transition?.path === location.pathname && transition.session) {
    const { session } = transition;
    transition.session = undefined;
    if (!transition.data) transition.release();
    return session;
  }
  cancelDeskNavigation();
  return readSession();
}

// Only a mounted workspace may consume a read, after the shell has checked
// fresh grants. The complete request must match, including branch and filters.
export async function deskFetch(init: RequestInit) {
  const pending = transition;
  if (
    !pending ||
    pending.session ||
    !pending.data ||
    pending.path !== location.pathname
  )
    return fetch("/api/access", init);
  const { data } = pending;
  pending.release();
  if (init.body !== data.body || init.signal?.aborted) {
    data.controller.abort();
    return fetch("/api/access", init);
  }
  init.signal?.addEventListener("abort", () => data.controller.abort(), {
    once: true,
  });
  const result = await data.response;
  if (!result) throw new TypeError("Workspace read interrupted");
  return result;
}
