// Only emit categories we control. Never serialize provider bodies or SQL errors.
export function accessFailure(error: unknown): [number, string] {
  const code =
    error instanceof Error && "code" in error ? error.code : undefined;
  switch (code) {
    case "P0411": return [409, "Preview capacity"];
    case "P0422": return [422, "Operation ineligible"];
    case "P0404": return [404, "Member unavailable"];
    case "P0409": return [409, "revision"];
    case "P0410": return [409, "slug"];
    case "AUTH_UNAVAILABLE":
    case "CONNECT_TIMEOUT":
    case "CONNECTION_CLOSED":
    case "CONNECTION_ENDED":
    case "ECONNREFUSED":
    case "ECONNRESET":
    case "ENOTFOUND":
    case "ETIMEDOUT":
    case "53300":
    case "57014":
    case "57P01":
    case "57P03":
      return [503, "Access unavailable"];
    default:
      if (typeof code === "string" && /^08[A-Z0-9]{3}$/.test(code))
        return [503, "Access unavailable"];
      return [403, "Access denied"];
  }
}
