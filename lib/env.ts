import { previewAdminAlias } from "./host";
import { runtimeDatabaseAllowed } from "./runtime-db";
import { z } from "zod";

type Input = Record<string, string | undefined>;
const localOrigin = z.url().refine((value) => {
  const url = URL.parse(value);
  if (!url) return false;
  return value === url.origin && url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
});
const publicKey = z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/);
const local = z.object({
  APP_ORIGIN: localOrigin.default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: localOrigin.default("http://127.0.0.1:55321"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey.optional(),
});
const staging = z.object({
  APP_ORIGIN: z.url().refine((value) => {
    const url = URL.parse(value);
    if (!url) return false;
    return value === url.origin && url.protocol === "https:" && url.hostname.includes(".");
  }),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
  STAGING_SUPABASE_REF: z.string().regex(/^[a-z0-9]{20}$/),
});

export function hosted() {
  return process.env.APP_ENV === "staging" || process.env.APP_ENV === "production";
}

const production = staging.omit({ STAGING_SUPABASE_REF: true }).extend({
  VERCEL_ENV: z.literal("production"),
  VERCEL_GIT_COMMIT_REF: z.literal("main"),
  APP_ENV: z.literal("production"),
  GYMOS_BASE_HOST: z.literal("gymcrest.harshalcreative.site"),
  PRODUCTION_SUPABASE_REF: z.string().regex(/^[a-z0-9]{20}$/),
  GYMOS_RUNTIME_URL: z.url(),
  GYMOS_SUPABASE_CA: z.string().trim().startsWith("-----BEGIN CERTIFICATE-----").endsWith("-----END CERTIFICATE-----"),
  GYMOS_PLATFORM_HOST: z.string(),
});

// Validate at build and request time. Never send private configuration to the client.
export function validateEnvironment(env: Input) {
  const mode = env.APP_ENV ?? "development";
  if (env.VERCEL_ENV === "production" || mode === "production") {
    const parsed = production.safeParse(env);
    if (!parsed.success || env.GYMOS_PREVIEW_SCOPE || env.GYMOS_PREVIEW_ADMIN_HOST !== undefined || env.GYMOS_TEST_WORKER ||
        env.STAGING_SUPABASE_REF || Object.keys(env).some(k => k.startsWith("RAZORPAY_") && env[k])) {
      throw new Error("Missing or mixed production configuration");
    }
    const config = parsed.data;
    const ref = config.PRODUCTION_SUPABASE_REF;
    if (config.APP_ORIGIN !== "https://accounts." + config.GYMOS_BASE_HOST ||
        config.GYMOS_PLATFORM_HOST !== "admin." + config.GYMOS_BASE_HOST ||
        config.NEXT_PUBLIC_SUPABASE_URL !== "https://" + ref + ".supabase.co" ||
        !runtimeDatabaseAllowed(new URL(config.GYMOS_RUNTIME_URL), true, ref)) {
      throw new Error("Production host or project mismatch");
    }
    return config;
  }
  if (env.VERCEL_ENV === "preview" && mode !== "staging") {
    throw new Error("Preview requires staging configuration");
  }
  if (mode === "staging") {
    const result = staging.safeParse(env);
    if (!result.success || result.data.NEXT_PUBLIC_SUPABASE_URL !==
        `https://${result.data.STAGING_SUPABASE_REF}.supabase.co`) {
      throw new Error("Invalid staging environment or project mismatch");
    }
    return result.data;
  }
  const result = local.safeParse({
    ...env,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
  });
  if (mode !== "development" || !result.success) {
    throw new Error("Invalid development environment");
  }
  return result.data;
}

export function deploymentMode(env: Input) {
  previewAdminAlias(env);
  if (env.VERCEL_ENV === "production" && (!env.APP_ENV || env.APP_ENV === "demo")) {
    if (env.PRODUCTION_SUPABASE_REF || env.GYMOS_RUNTIME_URL || env.GYMOS_PREVIEW_SCOPE) {
      throw new Error("Refusing a demo build with application credentials");
    }
    return "demo";
  }
  if (env.GYMOS_PREVIEW_SCOPE === "app" && (
    env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "staging-app" ||
    !env.VERCEL_BRANCH_URL?.endsWith(".vercel.app") ||
    env.APP_ORIGIN !== "https://" + env.VERCEL_BRANCH_URL ||
    env.GYMOS_BASE_HOST !== "preview.gymos.invalid" ||
    env.GYMOS_PLATFORM_HOST !== "admin.preview.gymos.invalid" ||
    !env.GYMOS_RUNTIME_URL || !env.GYMOS_SUPABASE_CA
  )) throw new Error("Invalid protected app preview");
  if (env.GYMOS_PREVIEW_SCOPE === "webhook") {
    if (env.VERCEL_ENV !== "preview" || env.APP_ENV !== "staging" ||
        env.VERCEL_GIT_COMMIT_REF !== "staging" ||
        !env.VERCEL_BRANCH_URL?.endsWith(".vercel.app") ||
        !/^[a-z0-9]{20}$/.test(env.STAGING_SUPABASE_REF ?? "") ||
        !env.GYMOS_RUNTIME_URL || !env.GYMOS_SUPABASE_CA ||
        !env.RAZORPAY_TEST_ACCOUNT || !env.RAZORPAY_WEBHOOK_SECRET) {
      throw new Error("Incomplete isolated webhook preview");
    }
    return "webhook";
  }
  validateEnvironment(env);
  return "app";
}

export function testCheckoutConfigured(env: Input) {
  if (env.APP_ENV === "staging")
    return env.VERCEL_ENV === "preview" &&
      env.VERCEL_GIT_COMMIT_REF === "staging-app" &&
      env.GYMOS_PREVIEW_SCOPE === "app" &&
      env.GYMOS_TEST_WORKER === "enabled";
  return !env.VERCEL_ENV && (env.APP_ENV ?? "development") === "development" &&
    Boolean(env.RAZORPAY_WEBHOOK_SECRET);
}
