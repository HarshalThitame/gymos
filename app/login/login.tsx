"use client";

import { Brand } from "@/components/crest";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Field } from "@/components/ui/primitives";
import "./login.css";
import SetupFlow, { headings, Workspace } from "../signup/setup";
import type { Setup } from "@/lib/onboarding";

type Access = {
  setup?: Setup;
  workspace?: Setup;
  state:
    | "confirmation"
    | "setup"
    | "signedOut"
    | "gym"
    | "platform"
    | "mfa"
    | "unassigned";
  grants?: {
    id: string;
    code: string;
    role: string;
    directory?: boolean;
    reports?: boolean;
    website?: boolean;
    leads?: boolean;
    invite: boolean;
    portal?: boolean;
  }[];
  factors?: string[];
  factor?: string;
  secret?: string;
};

export default function Login({
  base,
  resume = false,
  register = false,
  memberSignup = false,
  memberRegistration,
}: {
  base?: string;
  resume?: boolean;
  register?: boolean;
  memberSignup?: boolean;
  memberRegistration?: string;
}) {
  const [dark, setDark] = useState(true);
  const [role, setRole] = useState("reception");
  const [signup, setSignup] = useState(register);
  const [recovery, setRecovery] = useState<"request" | "reset" | null>(null);
  const [address, setAddress] = useState("");
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState<Access>({ state: "signedOut" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, check] = useState(resume);
  useEffect(() => {
    if (!resume) return;
    const controller = new AbortController();
    async function restore() {
      try {
        const response = await fetch("/api/access", {
          method: "POST", cache: "no-store",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify({action:"session"}),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) {
          if (![401,403].includes(response.status)) throw Error();
          return;
        }
        const next: Access = await response.json();
        if (controller.signal.aborted) return;
        if (next.state === "platform") {
          window.location.replace("/admin");
          return;
        }
        setSession(next);
      } catch {
        if (!controller.signal.aborted) setError("Could not check your session. Retry Resume existing session.");
      } finally {
        if (!controller.signal.aborted) check(false);
      }
    }
    void restore();
    return () => controller.abort();
  }, [resume]);
  if (checking) return <main role="status">Checking your session…</main>;
  async function send(action: string, fields: object = {}) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...fields }),
      });
      if (!result.ok) {
        const conflict =
          result.status === 409 ? (await result.json()).error : "";
        setError(
          action === "resetPassword" && [400,401,403,422].includes(result.status)
            ? "Reset unsuccessful. Request a fresh code, check your authenticator and choose a different password."
            : action === "confirm" && [400,401,403].includes(result.status)
            ? "This code is invalid or expired. Use the latest email or choose Resend email."
            : action === "verify" && [400,401,403].includes(result.status)
              ? "Check the selected device and enter a fresh authenticator code."
            : result.status === 409
            ? conflict === "Preview capacity"
              ? "All preview gym addresses are in use. Contact the preview operator."
              : conflict === "slug"
                ? "This gym address is taken. Edit your details and choose another."
                : "Your setup changed. Resume to reload the latest step."
            : result.status === 422
              ? action === "signup"
                ? "This password appeared in a data breach. Choose a different password."
                : "Choose a valid PNG or JPEG under the size limits."
              : result.status === 400
                ? "Check your input and try again."
                : result.status === 429
                  ? "Too many attempts. Try again in five minutes."
                  : result.status === 503
                    ? action === "logout"
                      ? "Sign-out unconfirmed. Please retry before leaving this device."
                      : "Authentication is temporarily unavailable. Try again later."
                    : result.status === 404
                      ? "Unknown gym address."
                      : "Access denied. Check your details and try again.",
        );
        return;
      }
      const next = await result.json();
      if (action === "recover") {
        setRecovery("reset");
        setNotice("If your email is registered, check your inbox for a reset code.");
      }
      if (action === "resetPassword") {
        setRecovery(null);
        setNotice("Password updated. Sign in again with your new password.");
      }
      if (action === "logout") setRole("reception");
      if (action === "confirm") {
        setSignup(false);
        setNotice(
          memberSignup
            ? "Email verified. Return to the gym tab, sign in and accept your invitation."
            : "Email verified. Sign in to continue.",
        );
      }
      if (action === "resend") setNotice("Check your inbox for a new code.");
      if (action === "logout") {
        setSignup(false);
        setAddress("");
      }
      if (
        ["logout", "login", "verify", "accept", "resetPassword"].includes(action) &&
        typeof BroadcastChannel !== "undefined"
      ) {
        const channel = new BroadcastChannel("gymos-session");
        channel.postMessage("changed");
        channel.close();
      }
      setSession(next);
    } catch {
      setError("Cannot connect. Check your network and retry.");
    } finally {
      setBusy(false);
    }
  }
  const branches =
    session.grants?.filter((g) => g.invite && g.role === "owner") ?? [];
  const factors = session.factor ? [session.factor] : (session.factors ?? []);
  const owner = session.grants?.some(g => g.role === "owner");
  const setupPage = Boolean(base && !memberSignup);
  const step = session.setup?.step;
  const progress = step === "details" ? 2 : step === "plan" ? 3 : step === "brand" ? 4 : step ? 5 : 1;
  return (
    <div className={"shell auth-shell" + (base ? " accounts" : "") + (setupPage ? " owner-setup" : "")}
      data-theme={setupPage ? (dark ? "dark" : "light") : undefined}>
      <main>
        <section className="panel" aria-busy={busy}>
          <div className="flex items-center gap-3">
            <Brand />
            {setupPage && <Button className="link ml-auto" onClick={() => setDark(!dark)}>
              {dark ? "Light" : "Dark"}
            </Button>}
          </div>
          {setupPage && step !== "expired" && (signup || session.setup || session.state === "mfa" || session.state === "confirmation") && (
            <div className="setup-progress">
              <span>Owner setup · {progress} of 5</span>
              <progress aria-label="Owner setup" value={progress} max={5} />
            </div>
          )}
          <h1>
            {recovery ? "Reset password" : session.setup
              ? headings[session.setup.step]
              : session.state === "confirmation"
                ? "Verify your email"
                : session.state === "signedOut"
                  ? signup
                    ? memberSignup
                      ? "Create your member account"
                      : "Create your owner account"
                    : "Sign in"
                  : session.state === "mfa"
                    ? "Two-step verification"
                    : session.workspace
                      ? "Owner workspace"
                      : "Account access"}
          </h1>
          {!recovery && memberRegistration && session.state === "signedOut" && (
            <p>
              Invited member?{" "}
              <a
                className="underline"
                href={memberRegistration}
                target="_blank"
                rel="noreferrer"
              >
                Verify a new account
              </a>
              , then sign in here and accept your code.
            </p>
          )}
          {!recovery && base && !memberSignup && session.state === "signedOut" && (
            <p className="intro">
              {signup
                ? "Set up your first branch and try GYMCREST free for 14 days. No payment details needed."
                : "Continue your gym setup or open your owner workspace."}
            </p>
          )}
          {base && session.state === "mfa" && !factors.length && (
            <p>
              Protect your owner account with a code from an authenticator app.
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <fieldset disabled={busy}>
            {recovery ? (
              <>
                <form key={recovery} onSubmit={event => {
                  event.preventDefault();
                  const fields = Object.fromEntries(new FormData(event.currentTarget));
                  if (recovery === "request") {
                    setAddress(String(fields.email));
                    void send("recover", fields);
                  } else {
                    void send("resetPassword", {...fields, email: address});
                  }
                }}>
                  {recovery === "request" ? (
                    <Field id="reset-email" name="email" type="email" autoComplete="username"
                      label="Registered email" defaultValue={address} required />
                  ) : (
                    <>
                      <Field id="reset-code" label="Email reset code" name="code" autoComplete="one-time-code"
                        inputMode="numeric" pattern="[0-9]{6,10}" required />
                      <Field id="new-password" label="New password (12 characters minimum)" type="password"
                        name="password" minLength={12} maxLength={128} autoComplete="new-password" required />
                      <details>
                        <summary>Use a backup authenticator</summary>
                        <label>Authenticator device
                          <select name="device"><option value="1">Device 1</option><option value="2">Device 2</option></select>
                        </label>
                      </details>
                      <Field id="reset-mfa" name="authenticator" inputMode="numeric" pattern="[0-9]{6}"
                        label="Authenticator code (required if enrolled)" autoComplete="off" />
                    </>
                  )}
                  <Button type="submit" className="primary">{recovery === "request" ? "Send reset code" : "Update password"}</Button>
                </form>
                {recovery === "reset" && <Button className="link" onClick={() => send("recover", {email:address})}>Resend reset code</Button>}
                <Button className="link" onClick={() => {setRecovery(null);setNotice("");setError("");}}>Back to sign in</Button>
              </>
            ) : session.state === "confirmation" ? (
              <>
                <p>
                  Check {address}. If you receive a verification link, open it,
                  then return here to sign in. If you receive a code, enter it
                  below.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send("confirm", {
                      email: address,
                      code: new FormData(e.currentTarget).get("code"),
                    });
                  }}
                >
                  <Field
                    id="email-code"
                    label="Email code"
                    name="code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6,10}"
                    required
                  />
                  <Button type="submit" className="primary">
                    Verify email
                  </Button>
                </form>
                <Button
                  className="link"
                  onClick={() => send("resend", { email: address })}
                >
                  Resend email
                </Button>
                <Button
                  onClick={() => {
                    setError("");
                    setSignup(false);
                    setSession({ state: "signedOut" });
                  }}
                >
                  Back to sign in
                </Button>
              </>
            ) : session.setup && base ? (
              <>
                <SetupFlow
                  key={session.setup.revision}
                  data={session.setup}
                  base={base}
                  send={send}
                />
                <Button className="link" onClick={() => send("session")}>
                  Resume setup
                </Button>
                <Button onClick={() => send("logout")}>Sign out</Button>
              </>
            ) : (
              <>
                {session.state === "signedOut" && memberSignup && !signup ? (
                  <p>
                    Continue on your gym’s login page. You can close this tab.
                  </p>
                ) : session.state === "signedOut" ? (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setAddress(
                          String(new FormData(e.currentTarget).get("email")),
                        );
                        void send(
                          signup ? "signup" : "login",
                          Object.fromEntries(new FormData(e.currentTarget)),
                        );
                      }}
                    >
                      <Field
                        id="email"
                        label="Email address"
                        name="email"
                        defaultValue={address}
                        autoComplete="username"
                        type="email"
                        required
                      />
                      <Field
                        id="password"
                        label={
                          signup
                            ? "Password (12 characters minimum)"
                            : "Password"
                        }
                        minLength={signup ? 12 : 1}
                        name="password"
                        type="password"
                        autoComplete={
                          signup ? "new-password" : "current-password"
                        }
                        required
                      />
                      <Button className="primary" type="submit">
                        {signup ? "Send verification email" : "Sign in"}
                      </Button>
                    </form>
                    {!signup && <Button className="link" onClick={() => {
                      setRecovery("request"); setNotice(""); setError("");
                    }}>Forgot password?</Button>}
                    {base && !memberSignup && (
                      <Button
                        className="link"
                        onClick={() => {
                          setSignup(!signup);
                          setError("");
                          setNotice("");
                        }}
                      >
                        {signup
                          ? "Already registered? Sign in"
                          : "Create an owner account"}
                      </Button>
                    )}
                    {base && (
                      <details>
                        <summary>Continue email verification</summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            setAddress(
                              String(
                                new FormData(e.currentTarget).get("email"),
                              ),
                            );
                            setError("");
                            setSession({ state: "confirmation" });
                          }}
                        >
                          <Field
                            id="pending"
                            label="Registered email"
                            name="email"
                            type="email"
                            required
                          />
                          <Button type="submit" className="link">
                            Enter existing code
                          </Button>
                        </form>
                      </details>
                    )}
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
                                Enter this setup key in your authenticator app.
                                Keep it private.
                                <br />
                                <code>{session.secret}</code>
                              </p>
                            )}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void send(
                                  "verify",
                                  Object.fromEntries(
                                    new FormData(e.currentTarget),
                                  ),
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
                          Lost your device? Select another enrolled authenticator above. If none is available, contact your administrator for identity verification. Never send a code to support.
                        </p>
                      </>
                    ) : (
                      <>
                        {session.state === "platform" ? (
                          <Link replace className="btn" href="/admin">
                            Open Super Admin
                          </Link>
                        ) : (
                          <>
                            {session.state === "unassigned" && (
                              <p>
                                No active branch access. Ask your gym owner for
                                an invitation.
                              </p>
                            )}
                            {session.workspace && (
                              <Workspace data={session.workspace} />
                            )}
                            {session.grants?.some(g => g.role === "trainer") && (
                              <Link replace href="/coach" className="btn primary" prefetch={false}>Open coach workspace</Link>
                            )}
                            {session.grants?.some((g) => g.directory) && (
                              <div className="desk-shortcuts">
                                <Link replace
                                  className="btn primary"
                                  href="/desk/members"
                                >
                                  Open members
                                </Link>
                                {session.grants.some(g => g.directory && g.role === "reception") && <Link replace className="btn" href="/desk/front-desk">Front desk</Link>}
                                {session.grants.some(
                                  (g) => g.directory && g.reports,
                                ) && (
                                  <>
                                    <Link replace className="btn" href="/desk/overview">Overview</Link>
                                    <Link replace className="btn" href="/desk/reports">
                                      Reports
                                    </Link>
                                  </>
                                )}
                                <Link replace className="btn" href="/desk/attendance">
                                  Attendance
                                </Link>
                                <Link replace className="btn" href="/desk/finance">
                                  Finance
                                </Link>
                                <Link replace className="btn" href="/desk/memberships">
                                  Memberships
                                </Link>
                                {session.grants.some(
                                  (g) => g.directory && g.leads,
                                ) && (
                                  <Link replace className="btn" href="/desk/leads">
                                    Leads
                                  </Link>
                                )}
                                {session.grants.some(
                                  (g) => g.directory && g.website,
                                ) && (
                                  <Link replace className="btn" href="/desk/website">
                                    Website
                                  </Link>
                                )}
                              </div>
                            )}
                            {owner && (
                              <div className="desk-shortcuts owner-tools">
                                <Link replace className="btn" href="/desk/subscription">
                                  Manage subscription
                                </Link>
                                <Link replace className="btn" href="/desk/support">
                                  Support tickets
                                </Link>
                              </div>
                            )}
                            {session.grants?.some((g) => g.portal) && (
                              <Link replace
                                prefetch={false}
                                href="/me/home"
                                className="btn primary"
                              >
                                Open member home
                              </Link>
                            )}
                            {session.grants?.map((g) => (
                              <p key={g.id + g.role}>
                                {g.code} · {g.role}
                              </p>
                            ))}
                            {branches.length > 0 &&
                              session.workspace?.step !== "expired" && (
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
                                    <select
                                      name="role"
                                      value={role}
                                      onChange={(e) => setRole(e.target.value)}
                                    >
                                      <option value="reception">
                                        Reception
                                      </option>
                                      <option value="manager">Manager</option>
                                      <option value="trainer">Trainer</option>
                                      <option value="member">Member</option>
                                    </select>
                                  </label>
                                  {role === "member" && (
                                    <>
                                      <Field
                                        label="Member number"
                                        name="number"
                                        id="invite-member"
                                        required
                                        maxLength={32}
                                      />
                                      <p>
                                        Verify the number and email in person.
                                        Accepting gives access to this member’s
                                        history and receipts. A new code
                                        replaces any pending code.
                                      </p>
                                    </>
                                  )}
                                  <Button className="primary" type="submit">
                                    Create invitation
                                  </Button>
                                  {session.secret && (
                                    <p role="status">
                                      Share privately with the recipient. Valid
                                      for 24 hours.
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
                        {owner && <p>Keep a backup authenticator on a separate device. At sign-in, select that device if your usual one is unavailable. Never share its setup key or code.</p>}
                        <Button className="link" onClick={() => send("enroll")}>
                          Add authenticator
                        </Button>
                      </>
                    )}
                    <Button onClick={() => send("logout")}>Sign out</Button>
                  </>
                )}
              </>
            )}
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </section>
      </main>
    </div>
  );
}
