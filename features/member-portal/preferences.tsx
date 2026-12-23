"use client";
import EmailCenter from "@/features/email-center";
import { useEffect, useState } from "react";
import { Button, Feedback } from "@/components/ui/primitives";
type Preference = { consented: boolean; enabled: boolean; blocked: boolean; session: string };
async function request(
  pref?: Preference,
  signal?: AbortSignal,
): Promise<Preference> {
  const r = await fetch("/api/access", {
    method: "POST",
    signal,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(pref ? { "X-Member-Session": pref.session } : {}),
    },
    body: JSON.stringify({
      action: "preferences",
      enabled: pref ? !pref.consented : undefined,
    }),
  });
  if (!r.ok)
    throw Error(
      r.status === 422
        ? "Email delivery unavailable. Contact your gym."
        : "Sign in again to check your preferences.",
    );
  return r.json();
}
export default function Preferences() {
  const [pref, set] = useState<Preference>();
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [saved, notify] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    request(undefined, ctrl.signal)
      .then(set)
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, []);
  async function change() {
    if (!pref || busy) return;
    lock(true);
    notify(false);
    fail("");
    try {
      set(await request(pref));
      notify(true);
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Connection lost. Refresh to check your choice."
          : (e as Error).message,
      );
    } finally {
      lock(false);
    }
  }
  return (
    <>
    <section className="panel">
      <h2>Renewal reminders</h2>
      <p>
        Receive an email at your verified account address 7 days and 1 day
        before membership expires. No marketing. You can switch these emails off
        at any time.
      </p>
      {!pref && !error && <Feedback state="Loading" />}
      {pref && (
        <>
          <p role="status">
            {saved ? "Saved. " : ""}Reminders are {pref.enabled ? "on" : "off"}.
          </p>
          {pref.blocked && (
            <p>Email delivery is suspended. Contact your gym.</p>
          )}
          {(!pref.blocked || pref.consented) && (
            <Button disabled={busy} className="primary" onClick={change}>
              {pref.consented ? "Turn off reminders" : "Allow renewal emails"}
            </Button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
    <EmailCenter audience="member" />
    </>
  );
}
