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
