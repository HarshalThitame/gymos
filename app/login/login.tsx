"use client";

import { useState } from "react";
import { Button, Field } from "@/components/ui/primitives";
import "./login.css";

type Access = {
  state: "signedOut" | "gym" | "platform" | "mfa" | "unassigned";
  grants?: { id: string; code: string; role: string; invite: boolean }[];
  factors?: string[];
  factor?: string;
  secret?: string;
};

export default function Login() {
  const [session, setSession] = useState<Access>({ state: "signedOut" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(action: string, fields: object = {}) {
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...fields }),
      });
      if (!result.ok) {
        setError(
          result.status === 429
            ? "Too many attempts. Try again in five minutes."
            : result.status === 503
              ? "Authentication is not configured."
              : result.status === 404
                ? "Unknown gym address."
                : "Access denied. Check your details and try again.",
        );
        return;
      }
      setSession(await result.json());
    } catch {
      setError("Cannot connect. Check your network and retry.");
    } finally {
      setBusy(false);
    }
  }
  const branches =
    session.grants?.filter((g) => g.invite && g.role === "owner") ?? [];
  const factors = session.factor ? [session.factor] : (session.factors ?? []);
  return (
    <div className="shell auth-shell">
      <main>
        <section className="panel" aria-busy={busy}>
          <div className="flex items-center gap-3">
            <span className="brand" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            GYMOS
          </div>
          <h1>
            {session.state === "signedOut"
              ? "Sign in"
              : session.state === "mfa"
                ? "Two-step verification"
                : "Account access"}
          </h1>
          <fieldset disabled={busy}>
            {session.state === "signedOut" ? (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(
                      "login",
                      Object.fromEntries(new FormData(e.currentTarget)),
                    );
                  }}
                >
                  <Field
                    id="email"
                    label="Email address"
                    name="email"
                    autoComplete="username"
                    type="email"
                    required
                  />
                  <Field
                    id="password"
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                  <Button className="primary" type="submit">
                    Sign in
                  </Button>
                </form>
                <Button className="link" onClick={() => send("session")}>
                  Resume existing session
                </Button>
              </>
            ) : (
              <>
                {session.state === "mfa" ? (
                  <>
                    {!factors.length ? (
                      <Button
                        className="primary"
                        onClick={() => send("enroll")}
                      >
                        Set up authenticator
                      </Button>
                    ) : (
                      <>
                        {session.secret && (
                          <p>
                            Enter this setup key in your authenticator app. Keep
                            it private.
                            <br />
                            <code>{session.secret}</code>
                          </p>
                        )}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void send(
                              "verify",
                              Object.fromEntries(new FormData(e.currentTarget)),
                            );
                          }}
                        >
                          <label>
                            Authenticator{" "}
                            <select name="factor">
                              {factors.map((id, i) => (
                                <option value={id} key={id}>
                                  Device {i + 1}
                                </option>
                              ))}
                            </select>
                          </label>
                          <Field
                            id="code"
                            name="code"
                            label="6-digit code"
                            inputMode="numeric"
                            pattern="[0-9]{6}"
                            autoComplete="one-time-code"
                            required
                          />
                          <Button className="primary" type="submit">
                            Verify
                          </Button>
                        </form>
                      </>
                    )}
                    <p>
                      Lost your device? Use a second enrolled authenticator or
                      contact your administrator.
                    </p>
                  </>
                ) : (
                  <>
                    {session.state === "platform" ? (
                      <p>Platform administrator verified.</p>
                    ) : (
                      <>
                        {session.state === "unassigned" && (
                          <p>
                            No active branch access. Ask your gym owner for an
                            invitation.
                          </p>
                        )}
                        {session.grants?.map((g) => (
                          <p key={g.id + g.role}>
                            {g.code} · {g.role}
                          </p>
                        ))}
                        {branches.length > 0 && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void send(
                                "invite",
                                Object.fromEntries(
                                  new FormData(e.currentTarget),
                                ),
                              );
                            }}
                          >
                            <h2>Invite a user</h2>
                            <Field
                              id="recipient"
                              label="Verified account email"
                              name="email"
                              type="email"
                              required
                            />
                            <label>
                              Branch{" "}
                              <select name="branch">
                                {branches.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.code}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Role{" "}
                              <select name="role">
                                <option value="reception">Reception</option>
                                <option value="manager">Manager</option>
                                <option value="member">Member</option>
                              </select>
                            </label>
                            <Button className="primary" type="submit">
                              Create invitation
                            </Button>
                            {session.secret && (
                              <p role="status">
                                Share privately with the recipient. Valid for 24
                                hours.
                                <br />
                                <code>{session.secret}</code>
                              </p>
                            )}
                          </form>
                        )}
                        <details>
                          <summary>Accept invitation</summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void send(
                                "accept",
                                Object.fromEntries(
                                  new FormData(e.currentTarget),
                                ),
                              );
                            }}
                          >
                            <Field
                              id="token"
                              label="Invitation code"
                              type="password"
                              name="token"
                              required
                              autoComplete="off"
                            />
                            <Button type="submit" className="primary">
                              Accept
                            </Button>
                          </form>
                        </details>
                      </>
                    )}
                    <Button className="link" onClick={() => send("enroll")}>
                      Add authenticator
                    </Button>
                  </>
                )}
                <Button onClick={() => send("logout")}>Sign out</Button>
              </>
            )}
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </section>
      </main>
    </div>
  );
}
