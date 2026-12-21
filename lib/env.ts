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

// Called only by Next config. Never forward the process environment to a client.
export function validateEnvironment(env: Input) {
  const mode = env.APP_ENV ?? "development";
  if (env.VERCEL_ENV === "production" || mode === "production") {
    throw new Error("Production deployment is disabled during initialization");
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
  if (env.VERCEL_ENV === "production" && (!env.APP_ENV || env.APP_ENV === "demo")) {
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
