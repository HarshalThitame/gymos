import { useState } from "react";
import { DetailDrawer, StatusBadge } from "@/components/management/controls";

export function PlatformAccount({
  count,
  close,
  denied,
}: {
  count: number | null;
  close: () => void;
  denied: () => void;
}) {
  const [confirm, ask] = useState(false);
  const [busy, lock] = useState(false);
  const [failed, fail] = useState(false);
  async function signOut() {
    if (busy) return;
    lock(true);
    fail(false);
    try {
      const res = await fetch("/api/access", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!res.ok || (await res.json()).state !== "signedOut") throw Error();
    } catch {
      fail(true);
      lock(false);
      return;
    }
    denied();
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("gymos-session");
        channel.postMessage("logout");
        channel.close();
      }
    } finally {
      window.location.replace("/login");
    }
  }
  return (
    <DetailDrawer title="Account" close={close}>
      <div className="grid gap-5">
        <div className="pc-row">
          <h3 className="font-bold">Super Admin</h3>
          <StatusBadge>MFA verified</StatusBadge>
        </div>
        <p>Platform workspace · Current session</p>
        <p>Verified authenticators · {count ?? "Unavailable"}</p>
        <p className="mg-note">
          Signing out ends this session, including other tabs using it. Other
          devices stay signed in.
        </p>
        {confirm ? (
          <>
            <strong>Sign out of this session?</strong>
            <div className="pc-row">
              <button
                className="btn"
                disabled={busy}
                onClick={() => {
                  ask(false);
                  fail(false);
                }}
              >
                Cancel
              </button>
              <button className="btn primary" disabled={busy} onClick={signOut}>
                {busy ? "Signing out…" : "Confirm sign out"}
              </button>
            </div>
          </>
        ) : (
          <button className="btn" onClick={() => ask(true)}>
            Sign out
          </button>
        )}
        {failed && (
          <p role="alert">Sign-out could not be confirmed. Try again.</p>
        )}
      </div>
    </DetailDrawer>
  );
}
