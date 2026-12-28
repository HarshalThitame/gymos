// Ingress must replace Host with the canonical public authority.
export function canonicalHost(headers: Pick<Headers, "get">, staging: boolean) {
  const raw = headers.get("host")?.toLowerCase();
  if (!raw || raw.length > 253 || !/^[a-z0-9.-]+(:[0-9]{1,5})?$/.test(raw))
    return;
  const origin = (staging ? "https://" : "http://") + raw;
  const url = URL.parse(origin);
  if (!url || url.host !== raw) return;
  if (
    url.hostname
      .split(".")
      .some((label) => !label || label.length > 63 || /^-|-$/.test(label))
  )
    return;
  if (!staging && !url.hostname.endsWith(".localhost")) return;
  if (staging && url.port) return;
  return url.hostname;
}

export function authority(headers: Headers, staging: boolean) {
  const origin =
    (staging ? "https://" : "http://") + headers.get("host")?.toLowerCase();
  if (
    headers.get("origin") !== origin ||
    (headers.has("sec-fetch-site") &&
      headers.get("sec-fetch-site") !== "same-origin")
  )
    return;
  return canonicalHost(headers, staging);
}

// A branch alias may receive signed events without becoming an admin or gym host.
export function billingHostAllowed(
  host: string,
  env: Record<string, string | undefined>,
) {
  if (env.APP_ENV !== "staging")
    return !env.VERCEL_ENV && host === "admin.localhost";
  if (
    env.VERCEL_ENV &&
    (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "staging")
  )
    return false;
  return (
    host === env.GYMOS_PLATFORM_HOST ||
    (env.VERCEL_ENV === "preview" && host === env.VERCEL_BRANCH_URL)
  );
}

// Optional, operator-assigned alias on the protected staging-app deployment.
export function previewAdminAlias(env: Record<string, string | undefined>) {
  const alias = env.GYMOS_PREVIEW_ADMIN_HOST;
  if (alias === undefined) return;
  if (
    env.APP_ENV !== "staging" ||
    env.VERCEL_ENV !== "preview" ||
    env.VERCEL_GIT_COMMIT_REF !== "staging-app" ||
    env.GYMOS_PREVIEW_SCOPE !== "app" ||
    !env.VERCEL_BRANCH_URL ||
    env.APP_ORIGIN !== "https://" + env.VERCEL_BRANCH_URL ||
    !/^gymcrest-admin-qa-[a-z0-9](?:[a-z0-9-]{0,43}[a-z0-9])?\.vercel\.app$/.test(alias) ||
    alias === env.VERCEL_BRANCH_URL ||
    alias === env.VERCEL_URL ||
    alias === env.VERCEL_PROJECT_PRODUCTION_URL
  ) throw new Error("Invalid protected preview Admin alias");
  return alias;
}

export async function resolvePreviewHost(
  hostname: string,
  env: Record<string, string | undefined>,
  isGym: (host: string) => Promise<boolean>,
) {
  const admin = previewAdminAlias(env);
  if (hostname === env.VERCEL_BRANCH_URL && env.APP_ORIGIN === "https://" + hostname)
    return "@accounts";
  if (!hostname.endsWith(".vercel.app")) return null;
  const gym = await isGym(hostname);
  if (hostname === admin) return gym ? null : "@platform";
  return gym ? hostname : null;
}
