import { dashboardAction, dashboardResponse } from "@/features/dashboard/schema";
import { fitnessAction } from "@/features/fitness/schema";
import { operationsAction } from "@/features/operations/schema";
import "server-only";
import { passwordScreen } from "./password-screen";
import { hosted, testCheckoutConfigured, validateEnvironment } from "@/lib/env";
import { runtimeDatabaseAllowed } from "@/lib/runtime-db";
import { subscriptionAction } from "@/features/subscriptions/schema";
import { leadsAction, preferencesAction } from "@/features/crm/schema";
import { portalAction, invitation } from "@/features/member-portal/schema";
import {
  websiteAction,
  enquiryAction,
} from "@/features/website-builder/schema";
import { reportAction } from "@/features/analytics/schema";
import { attendanceAction } from "@/features/attendance/schema";
import { financeAction } from "@/features/finance/schema";
import { contractAction } from "@/features/memberships/schema";
import { memberAction } from "@/features/members/schema";
import { directory } from "./members";
import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { authority, resolvePreviewHost } from "@/lib/host";
import { NextRequest, NextResponse } from "next/server";

import { setupActions } from "@/lib/onboarding";
import { accountsHost, appPreview, gymBase, normalizeLogo, setup } from "./onboarding";

const email = z.email().max(254).toLowerCase();
const action = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("deskAdmin"),
    branch: z.uuid(),
    command: z.union([
      z.strictObject({ op: z.enum(["staff", "settings", "hours"]) }),
      z.strictObject({ op: z.enum(["cancel", "remove"]), id: z.uuid() }),
      z.strictObject({
        op: z.literal("saveHours"),
        revision: z.int().nonnegative(),
        days: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/)
          .refine((day) => day.slice(0, 5) < day.slice(6)).nullable()).length(7),
      }),
      z.strictObject({
        op: z.literal("save"),
        expectedName: z.string().min(1).max(80),
        revision: z.int().nonnegative(),
        name: setupActions[0].shape.name,
        address: setupActions[0].shape.address,
      }),
    ]),
  }),
  ...setupActions,
  memberAction,
  dashboardAction,
  fitnessAction,
  contractAction,
  reportAction,
  websiteAction,
  enquiryAction,
  attendanceAction,
  financeAction,
  z.strictObject({
    action: z.literal("signup"),
    email,
    password: z.string().min(12).max(128),
  }),
  z.strictObject({
    action: z.literal("confirm"),
    email,
    code: z.string().regex(/^\d{6,10}$/),
  }),
  z.strictObject({ action: z.literal("resend"), email }),
  z.strictObject({ action: z.literal("recover"), email }),
  z.strictObject({
    action: z.literal("resetPassword"),
    email,
    code: z.string().regex(/^\d{6,10}$/),
    password: z.string().min(12).max(128),
    authenticator: z.union([z.literal(""), z.string().regex(/^\d{6}$/)]).optional(),
    device: z.enum(["1", "2"]).optional(),
  }),
  z.strictObject({
    action: z.literal("login"),
    email,
    password: z.string().min(1).max(256),
  }),
  z.strictObject({
    action: z.literal("verify"),
    factor: z.uuid(),
    code: z.string().regex(/^\d{6}$/),
  }),
  invitation,
  portalAction,
  operationsAction,
  subscriptionAction,
  leadsAction,
  preferencesAction,
  z.strictObject({
    action: z.literal("emailCenter"),
    audience: z.enum(["member", "owner", "platform"]),
    command: z.union([
      z.strictObject({ op: z.literal("read") }),
      z.strictObject({ op: z.enum(["consent", "reply"]), enabled: z.boolean() }),
    ]),
  }),
  z.strictObject({
    action: z.literal("accept"),
    token: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.strictObject({ action: z.literal("session") }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("enroll") }),
]);
const userSchema = z.object({
  id: z.uuid(),
  email_confirmed_at: z.string(),
  factors: z
    .array(
      z.object({
        id: z.uuid(),
        factor_type: z.string(),
        status: z.string(),
      }),
    )
    .optional(),
});
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const reply = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const deny = (status = 403) => reply({ error: "Access unavailable" }, status);
let pool: ReturnType<typeof postgres> | undefined;

export function runtimePool() {
  const secure = hosted();
  const dsn = process.env.GYMOS_RUNTIME_URL;
  if (!dsn) return null;
  const db = new URL(dsn);
  const ref = process.env.APP_ENV === "production"
    ? process.env.PRODUCTION_SUPABASE_REF : process.env.STAGING_SUPABASE_REF;
  if (process.env.APP_ENV === "production") validateEnvironment(process.env);
  if (!runtimeDatabaseAllowed(db, secure, ref))
    return null;
  return (pool ??= postgres(dsn, {
    prepare: false,
    max: secure ? 2 : 5,
    connect_timeout: 5,
    idle_timeout: 15,
    ssl: !secure ? false : process.env.GYMOS_SUPABASE_CA
      ? { ca: process.env.GYMOS_SUPABASE_CA, rejectUnauthorized: true }
      : "verify-full",
    onnotice: () => {},
  }));
}

export async function resolveHost(hostname: string) {
  const secure = hosted();
  if (process.env.APP_ENV === "production" && !hostname.endsWith("." + gymBase())) return null;
  const sql = runtimePool();
  if (!sql) return null;
  if (appPreview()) {
    const host = await resolvePreviewHost(hostname, process.env, async (candidate) => {
      const [domain] = await sql`select gymos.resolve_host(${candidate}) as id`;
      return !!domain?.id;
    });
    return host ? { sql, host } : null;
  }
  const platform =
    hostname ===
    (secure ? process.env.GYMOS_PLATFORM_HOST : "admin.localhost");
  const accounts = hostname === accountsHost();
  const host = platform ? "@platform" : accounts ? "@accounts" : hostname;
  if (!platform && !accounts) {
    const [domain] = await sql`select gymos.resolve_host(${host}) as id`;
    if (!domain?.id) return null;
  }
  return { sql, host };
}

export async function access(req: NextRequest) {
  const secure = hosted();
  const hostname = authority(req.headers, secure);
  if (
    !hostname ||
    req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  )
    return deny();
  const length = Number(req.headers.get("content-length"));
  if (!Number.isInteger(length) || length < 1 || length > 1401000)
    return deny(400);
  const parsed = action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return deny(400);
  const input = parsed.data;
  if (
    input.action !== "members" &&
    input.action !== "website" &&
    length > (input.action === "brand" ? 351000 : 4096)
  )
    return deny(400);
  const env = validateEnvironment(process.env);
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) return deny(503);
  const context = await resolveHost(hostname);
  if (!context) return deny(404);
  const { sql, host } = context;
  const accounts = host === "@accounts";
  if (
    !accounts &&
    ["signup", "confirm", "resend", "details", "activate", "brand"].includes(
      input.action,
    )
  )
    return deny(404);
  if (host.startsWith("@") && ["accept", "invite"].includes(input.action))
    return deny();
  const cookie = secure ? "__Host-gymos" : "gymos";
  let token = req.cookies.get(cookie)?.value;
  const limits = async (id: string, cap: number) => {
    const [result] =
      await sql`select gymos.throttle(${sha(input.action + "|" + id)},${cap}) as ok`;
    return result?.ok === true;
  };
  if (input.action !== "logout") {
    // Only a trusted ingress may populate the secure client IP header.
    const ip = secure ? req.headers.get("x-vercel-forwarded-for") : "loopback";
    if (!ip || !(await limits("ip:" + ip, 120))) return deny(429);
    if (
      "email" in input &&
      !(await limits(
        "email:" + input.email,
        ["signup", "resend", "recover"].includes(input.action) ? 3 : input.action === "resetPassword" ? 5 : 10,
      ))
    )
      return deny(429);
  }
  if (input.action === "enquiry") {
    if (host.startsWith("@")) return deny();
    if (
      !(await limits("host:" + host, 100)) ||
      !(await limits("phone:" + host + input.phone, 3))
    )
      return deny(429);
    await sql`select gymos.website_enquire(${host},${input.revision},${"+91" + input.phone},${input.message})`;
    return reply({ received: true });
  }
  async function provider(path: string, body?: object, method = body ? "POST" : "GET") {
    const unavailable = () => {
      throw Object.assign(new Error("Auth unavailable"), { code: "AUTH_UNAVAILABLE" });
    };
    const response = await fetch(
      env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/" + path,
      {
        method,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          apikey: key!,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    ).catch(unavailable);
    if (response.status >= 500) unavailable();
    // Recovery requests always return the same acknowledgement for known and unknown emails.
    if (path === "recover") return null;
    if (!response.ok) throw new Error("Auth denied");
    return response.status === 204 ? null : response.json();
  }
  if (
    input.action === "signup" ||
    input.action === "resend" ||
    input.action === "confirm"
  ) {
    token = undefined;
    if (input.action === "signup" && secure) {
      const verdict = await passwordScreen(input.password);
      if (verdict === "blocked") return deny(422);
      if (verdict !== "clear") return deny(503);
    }
    if (input.action === "signup")
      await provider("signup", {
        email: input.email,
        password: input.password,
      });
    if (input.action === "resend")
      await provider("resend", { type: "signup", email: input.email });
    if (input.action === "confirm") {
      await provider("verify", {
        email: input.email,
        token: input.code,
        type: "signup",
      });
      return reply({ state: "signedOut" });
    }
    return reply({ state: "confirmation" });
  }
  if (input.action === "logout") {
    if (token) {
      const digest = sha(token);
      // Either system can invalidate the session when the other is unavailable.
      const [local, remote] = await Promise.allSettled([
        sql.begin(async (tx) => {
          await tx`select set_config('gymos.host',${host},true)`;
          await tx`select gymos.end_session(${digest})`;
        }),
        provider("logout?scope=local", {}),
      ]);
      if (local.status === "rejected" && remote.status === "rejected")
        return deny(503);
    }
    const out = reply({ state: "signedOut" });
    out.cookies.set(cookie, "", {
      path: "/",
      secure,
      httpOnly: true,
      sameSite: "strict",
      maxAge: 0,
    });
    return out;
  }
  const authResult = z.object({ access_token: z.string() });
  if (input.action === "recover") {
    token = undefined;
    await provider("recover", { email: input.email });
    return reply({ state: "signedOut" });
  }
  if (input.action === "resetPassword") {
    token = undefined;
    if (secure) {
      const verdict = await passwordScreen(input.password);
      if (verdict !== "clear") return deny(verdict === "blocked" ? 422 : 503);
    }
    // Never issue a desk cookie for a recovery session or accept an existing login as proof.
    token = authResult.parse(await provider("verify", {
      type: "recovery", email: input.email, token: input.code,
    })).access_token;
    let changed = false;
    try {
      const original = await identity(token);
      const enrolled = original.user.factors?.filter(f => f.status === "verified") ?? [];
      if (enrolled.length) {
        const factor = enrolled.filter(f => f.factor_type === "totp")[Number(input.device ?? "1")-1];
        if (!factor || !input.authenticator) return deny();
        const path = "factors/" + factor.id;
        const challenge = z.object({id:z.uuid()}).parse(await provider(path+"/challenge", {}));
        token = authResult.parse(await provider(path+"/verify", {
          challenge_id: challenge.id, code: input.authenticator,
        })).access_token;
        const elevated = await identity(token);
        if (elevated.user.id !== original.user.id || elevated.claims.aal !== "aal2") return deny();
      }
      await provider("user", { password: input.password }, "PUT");
      changed = true;
    } finally {
      await provider(changed ? "logout?scope=global" : "logout?scope=local", {});
    }
    const out = reply({state:"signedOut"});
    out.cookies.set(cookie, "", {path:"/", secure, httpOnly:true, sameSite:"strict", maxAge:0});
    return out;
  }
  if (input.action === "login") {
    token = undefined;
    token = authResult.parse(
      await provider("token?grant_type=password", {
        email: input.email,
        password: input.password,
      }),
    ).access_token;
  }
  if (!token) return deny(401);
  // Validate this exact token with Auth before reading its assurance and session claims.
  async function identity(jwt: string) {
    const user = userSchema.parse(await provider("user"));
    const claims = z
      .object({
        sub: z.uuid(),
        session_id: z.uuid(),
        aal: z.enum(["aal1", "aal2"]),
        exp: z.number(),
      })
      .parse(
        JSON.parse(Buffer.from(jwt.split(".")[1]!, "base64url").toString()),
      );
    if (user.id !== claims.sub || claims.exp <= Date.now() / 1000)
      throw new Error("Invalid session");
    return { user, claims };
  }
  const originalDigest = sha(token);
  let verified = await identity(token);
  if (
    [
      "invite",
      "accept",
      "verify",
      "enroll",
      "details",
      "activate",
      "brand",
    ].includes(input.action) &&
    !(await limits("user:" + verified.user.id, 10))
  )
    return deny(429);
  async function scoped<T>(work: (tx: postgres.TransactionSql) => Promise<T>) {
    const { claims } = verified;
    return sql.begin(async (tx) => {
      await tx`select set_config('gymos.actor',${claims.sub},true),set_config('gymos.host',${host},true),set_config('gymos.aal',${claims.aal},true)`;
      const digest = sha(token!);
      const prior = input.action === "verify" && digest !== originalDigest
        ? originalDigest : "";
      await tx`select set_config('gymos.cookie_digest',${digest},true),set_config('gymos.prior_digest',${prior},true)`;
      const [session] =
        await tx`select gymos.bind_session(${claims.session_id},${input.action === "login"}) as ok`;
      if (!session?.ok) throw new Error("Session denied");
      return work(tx);
    });
  }
  if (input.action === "verify" || input.action === "enroll") {
    await scoped(async () => true);
    if (input.action === "enroll") {
      if (
        verified.user.factors?.some((f) => f.status === "verified") &&
        verified.claims.aal !== "aal2"
      )
        return deny();
      const factor = z
        .object({ id: z.uuid(), totp: z.object({ secret: z.string() }) })
        .parse(
          await provider("factors", {
            factor_type: "totp",
            friendly_name: "GYMCREST " + randomBytes(4).toString("hex"),
          }),
        );
      return reply({
        state: "mfa",
        factor: factor.id,
        secret: factor.totp.secret,
      });
    }
    const path = "factors/" + input.factor;
    const challenge = z
      .object({ id: z.uuid() })
      .parse(await provider(path + "/challenge", {}));
    token = authResult.parse(
      await provider(path + "/verify", {
        challenge_id: challenge.id,
        code: input.code,
      }),
    ).access_token;
    verified = await identity(token);
    if (verified.claims.aal !== "aal2") return deny();
  }
  const factors =
    verified.user.factors
      ?.filter((f) => f.status === "verified" && f.factor_type === "totp")
      .map((f) => f.id) ?? [];
  if (input.action === "brand" && input.logo) {
    if (verified.claims.aal !== "aal2") return deny();
    try {
      input.logo = await normalizeLogo(input.logo);
    } catch {
      return deny(422);
    }
  }
  if (input.action === "emailCenter") {
    const { audience, command } = input;
    if (accounts || (audience === "platform") !== (host === "@platform") ||
      ((audience !== "member" || factors.length) && verified.claims.aal !== "aal2") ||
      (audience === "platform" && command.op !== "read") ||
      (command.op === "reply" && audience !== "owner")) return deny();
    const marker = sha("email:" + host + ":" + audience + ":" + verified.claims.session_id);
    if (command.op !== "read" && req.headers.get("X-Member-Session") !== marker) return deny();
    if (!(await limits(command.op + verified.user.id, command.op === "read" ? 30 : 12)))
      return deny(429);
    return scoped(async (tx) => {
      const [row] = await tx`select gymos.email_center(${audience},${command.op},
        ${command.op === "read" ? null : command.enabled}) as result`;
      return reply({ ...row!.result, session: marker });
    });
  }
  if ((input.action === "dashboard" && input.view === "member") ||
      (input.action === "fitness" && input.command.op === "mine")) {
    const marker = req.headers.get("X-Member-Session");
    if (marker !== null && marker !== sha("portal:" + verified.claims.session_id))
      return deny();
  }
  if (input.action === "dashboard") {
    const platform = input.view === "platform";
    if (accounts || platform !== (host === "@platform") ||
      (!platform && host.startsWith("@")) ||
      ((platform || factors.length) && verified.claims.aal !== "aal2")) return deny();
    if (!(await limits("dashboard:" + verified.user.id, 40))) return deny(429);
    return scoped(async (tx) => {
      const [row] = await tx`select gymos.dashboard(${input.view},${input.branch ?? null},
        ${input.range?.from ?? null},${input.range?.to ?? null},
        ${input.cursor?.at ?? null},${input.cursor?.id ?? null}) as result`;
      const output = dashboardResponse.safeParse(row?.result);
      if (!output.success || output.data.view !== input.view ||
        output.data.branch !== (input.branch ?? null)) return deny(503);
      return reply(output.data);
    });
  }
  if (input.action === "operations") {
    if (
      accounts ||
      verified.claims.aal !== "aal2" ||
      (host !== "@platform" && input.command.tab !== "support")
    )
      return deny();
    if (!(await limits("operations:" + verified.user.id, 80))) return deny(429);
    return scoped(async (tx) => {
      const [row] =
        input.command.tab === "records"
          ? await tx`select gymos.platform_records(${tx.json(input.command)}) as result`
          : input.command.op === "salesQueue" || input.command.op === "trialLookup"
          ? await tx`select gymos.platform_sales(${tx.json(input.command)}) as result`
          : input.command.tab === "gyms"
          ? await tx`select gymos.platform_gyms(${tx.json(input.command)}) as result`
          : input.command.op === "subscriptions"
            ? await tx`select gymos.platform_subscriptions(${tx.json(input.command)}) as result`
            : await tx`select gymos.operations(${tx.json(input.command)}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "subscription") {
    if (host.startsWith("@") || verified.claims.aal !== "aal2") return deny();
    const c = input.command;
    if (
      !(await limits("gym:" + host, 120)) ||
      !(await limits(c.op + verified.user.id, c.op === "read" ? 60 : 6))
    )
      return deny(429);
    const account = process.env.RAZORPAY_TEST_ACCOUNT;
    const configured = Boolean(
      account && /^[A-Za-z0-9_]{4,64}$/.test(account) && testCheckoutConfigured(process.env),
    );
    function mapping(plan: string, cycle: string, version = 1) {
      if (!configured || !["starter", "growth", "professional"].includes(plan)) return;
      const key = "RAZORPAY_" + plan.toUpperCase() + "_" + cycle.toUpperCase();
      const value = process.env[version === 1 ? key : key + "_V" + version];
      return value && /^plan_[a-zA-Z0-9]+$/.test(value) ? value : undefined;
    }
    if ((c.op === "checkout" || c.op === "change") && !mapping(c.plan, c.cycle, c.version)) {
      // Resolve the live grant before reporting provider availability.
      return scoped(async (tx) => {
        const [grant] =
          await tx`select gymos.allowed(${input.branch},'subscription.manage') as ok`;
        return grant?.ok ? deny(503) : deny();
      });
    }
    const command =
      c.op === "checkout"
        ? {
            ...c,
            account: account!,
            providerPlan: mapping(c.plan, c.cycle, c.version)!,
          }
        : c;
    return scoped(async (tx) => {
      const [row] =
        await tx`select gymos.subscription_command(${input.branch},${tx.json(command)}) as result`;
      if (c.op === "export") return reply(row!.result);
      const plans = row!.result.plans as { code: string; version: number }[];
      const enabled = plans.flatMap(({ code, version }) =>
        ["monthly", "annual"]
          .filter((cycle) => mapping(code, cycle, version))
          .map((cycle) => code + "_" + cycle),
      );
      return reply({ ...row!.result, enabled });
    });
  }
  if (input.action === "website") {
    if (host.startsWith("@") || verified.claims.aal !== "aal2") return deny();
    if (!(await limits("user:" + verified.user.id, 60))) return deny(429);
    const c = input.command;
    return scoped(async (tx) => {
      if (c.op === "media" && c.image) {
        const [permission] =
          await tx`select gymos.website_access(${input.branch}) as ok`;
        if (!permission?.ok) return deny();
        try {
          c.image = await normalizeLogo(c.image, c.slot !== "logo");
        } catch {
          return deny(422);
        }
      }
      const [row] =
        await tx`select gymos.website_command(${input.branch},${tx.json(c)}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "fitness") {
    if (host.startsWith("@") || (factors.length && verified.claims.aal !== "aal2"))
      return deny();
    if (!(await limits("fitness:" + verified.user.id, 40))) return deny(429);
    return scoped(async (tx) => {
      const [row] =
        await tx`select gymos.fitness_command(${input.branch},${tx.json(input.command)}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "deskAdmin") {
    if (host.startsWith("@") || verified.claims.aal !== "aal2") return deny();
    if (!(await limits("desk:" + verified.user.id, 40))) return deny(429);
    return scoped(async (tx) => {
      if (input.command.op === "save") {
        // Serialize profile writers across branches of the server-resolved tenant.
        await tx`select pg_advisory_xact_lock(hashtextextended(gymos.scope()::text, 9))`;
        const [current] = await tx`select gymos.desk_admin(${input.branch},'{"op":"settings"}'::jsonb)->>'name' as name`;
        if (current?.name !== input.command.expectedName) return deny(409);
      }
      const [row] =
        await tx`select gymos.desk_admin(${input.branch},${tx.json(input.command)}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "reports") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    if (!(await limits("reports:" + verified.user.id, 40))) return deny(429);
    return scoped(async (tx) => {
      const [row] =
        await tx`select gymos.branch_report(${input.branch},${input.range?.from ?? null},${input.range?.to ?? null}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "leads" || input.action === "preferences") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    if (!(await limits("actor:" + verified.user.id, 60))) return deny(429);
    const marker = sha("portal:" + verified.claims.session_id);
    if (
      input.action === "preferences" &&
      input.enabled !== undefined &&
      req.headers.get("X-Member-Session") !== marker
    )
      return deny();
    return scoped(async (tx) => {
      const [row] =
        input.action === "leads"
          ? await tx`select gymos.lead_command(${input.branch},${tx.json(input.command)}) as result`
          : await tx`select gymos.reminder_preference(${input.enabled ?? null}) as result`;
      return reply(
        input.action === "preferences"
          ? { ...row!.result, session: marker }
          : row!.result,
      );
    });
  }
  if (input.action === "portal") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    if (!(await limits("actor:" + verified.user.id, 90))) return deny(429);
    return scoped(async (tx) => {
      const [row] = await tx`select gymos.member_portal() as result`;
      return reply({
        ...row!.result,
        expires: verified.claims.exp,
        session: sha("portal:" + verified.claims.session_id),
      });
    });
  }
  if (input.action === "attendance") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    const command = input.command;
    const key = z.uuid().safeParse(req.headers.get("Idempotency-Key"));
    if (command.op === "manual" && !key.success) return deny(400);
    if (
      !(await limits("host:" + host, 1200)) ||
      !(await limits("actor:" + verified.user.id, 110)) ||
      (command.op === "scan" && !(await limits("scan:" + verified.user.id, 15)))
    )
      return deny(429);
    const proof = sha(verified.claims.session_id);
    const nonce =
      command.op === "rotate" ? randomBytes(32).toString("hex") : undefined;
    const payload =
      command.op === "scan"
        ? { op: "scan", digest: sha(command.token) }
        : nonce
          ? { ...command, digest: sha(nonce) }
          : command;
    return scoped(async (tx) => {
      if (command.op === "scan") {
        const session = req.headers.get("X-Member-Session");
        if (
          session !== null &&
          session !== sha("portal:" + verified.claims.session_id)
        )
          return deny();
        const [scope] = await tx`select gymos.portal_branch() as branch`;
        if (scope?.branch !== input.branch) return deny();
      }
      const [row] =
        await tx`select gymos.attendance_command(${input.branch},${tx.json(payload)},${proof},${key.data ?? null}) as result`;
      return reply(nonce ? { ...row!.result, token: nonce } : row!.result);
    });
  }
  if (input.action === "finance") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    const key = z.uuid().safeParse(req.headers.get("Idempotency-Key"));
    if (!["list", "period"].includes(input.command.op) && !key.success) return deny(400);
    if (!(await limits("finance:" + verified.user.id, 100))) return deny(429);
    return scoped(async (tx) => {
      const [row] =
        await tx`select gymos.finance_command(${input.branch},${tx.json(input.command)},${key.data ?? null}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "contracts") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    if (!(await limits("contracts:" + verified.user.id, 100))) return deny(429);
    return scoped(async (tx) => {
      const [row] =
        await tx`select gymos.contract_command(${input.branch},${tx.json(input.command)}) as result`;
      return reply(row!.result);
    });
  }
  if (input.action === "members") {
    if (
      host.startsWith("@") ||
      (factors.length && verified.claims.aal !== "aal2")
    )
      return deny();
    if (
      ["export", "preview", "import"].includes(input.command.op) &&
      !(await limits("transfer:" + verified.user.id, 30))
    )
      return deny(429);
    return scoped(async (tx) => directory(tx, input));
  }
  const result = await scoped(async (tx) => {
    if (accounts) {
      if (verified.claims.aal !== "aal2") {
        if (["details", "activate", "brand"].includes(input.action))
          throw new Error("MFA required");
        return { state: "mfa", factors };
      }
      if (
        input.action === "details" ||
        input.action === "activate" ||
        input.action === "brand"
      ) {
        const { action, ...data } = input;
        return { state: "setup", setup: await setup(tx, action, data) };
      }
      return { state: "setup", setup: await setup(tx) };
    }
    if (input.action === "invite" && verified.claims.aal !== "aal2")
      throw new Error("MFA required");
    const restricted = verified.claims.aal !== "aal2" && factors.length > 0;
    if (restricted && input.action === "accept")
      throw new Error("MFA required");
    if (restricted) return { state: "mfa", factors };
    if (input.action === "accept")
      await tx`select gymos.accept_invite(${sha(input.token)})`;
    const [access] = await tx`select gymos.access_info() as state`;
    const state = access?.state;
    if (state === "denied") throw new Error("Denied");
    if (input.action === "invite" && state !== "gym")
      throw new Error("Grant required");
    if (state !== "gym") return { state, factors };
    const grants =
      await tx`with roles as materialized (
        select distinct branch,role_code from gymos.grants_for_actor()
      ), rights as materialized (
        select b.id,b.code,gymos.allowed(b.id,'staff.invite') as invite,
          gymos.directory_access(b.id) as directory,
          (gymos.allowed(b.id,'reports.read') or gymos.allowed(b.id,'reports.branch')) as reports,
          gymos.website_access(b.id) as website,
          case when gymos.allowed(b.id,'self.read') then (select gymos.portal_branch())=b.id end as portal,
          gymos.lead_access(b.id) as leads
        from gymos.branches b where b.id in (select branch from roles)
      )
      select r.*,g.role_code as role from rights r join roles g on g.branch=r.id order by r.code,g.role_code`;
    if (input.action === "invite") {
      const secret = randomBytes(32).toString("hex");
      if (input.role === "member") {
        await tx`select gymos.invite_member(${input.branch},${input.email},${input.number!},${sha(secret)})`;
      } else
        await tx`select gymos.issue_invite(${input.branch},${input.email},${input.role},${sha(secret)})`;
      return { state, grants, secret };
    }
    const workspace = grants.some((g) => g.role === "owner")
      ? await setup(tx)
      : null;
    return { state, grants, workspace };
  });
  const out = reply(result);
  if (input.action === "login" || input.action === "verify") {
    out.cookies.set(cookie, token, {
      path: "/",
      secure,
      httpOnly: true,
      sameSite: "strict",
      expires: new Date(verified.claims.exp * 1000),
    });
  }
  return out;
}
