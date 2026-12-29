"use client";

import { useSyncExternalStore } from "react";

const changed = "gymcrest:navigation";

function subscribe(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(changed, notify);
  };
}

const search = () => location.search;
const serverSearch = () => "";

export function pushWorkspace(url: string | URL, layer?: string) {
  history.pushState(layer ? { layer } : null, "", url);
  window.dispatchEvent(new Event(changed));
}

// Read the actual history entry synchronously, including rapid Back after
// reload. Keep searches, roster data and credentials out of the URL.
export function useWorkspaceHistory() {
  const params = new URLSearchParams(
    useSyncExternalStore(subscribe, search, serverSearch),
  );
  function update(
    patch: Record<string, string | undefined>,
    replace = false,
    layer?: string,
  ) {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    if (url.href === location.href) return;
    if (!replace) return pushWorkspace(url, layer);
    history.replaceState(layer ? { layer } : null, "", url);
    window.dispatchEvent(new Event(changed));
  }
  function close(layer: string, patch: Record<string, undefined>) {
    if (history.state?.layer === layer) history.back();
    else update(patch, true);
  }
  return { params, update, close };
}
