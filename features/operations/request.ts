import { operationsAction } from "./schema";
export class AccessDenied extends Error {}

export async function operationsRequest<T>(
  command: object,
  signal?: AbortSignal,
): Promise<T> {
  const parsed = operationsAction.safeParse({ action: "operations", command });
  if (!parsed.success)
    throw Error(
      "tab" in command && command.tab === "support"
        ? "Enter a non-blank message and check the ticket fields."
        : "Check the fields and select a future follow-up in IST for open leads.",
    );
  const res = await fetch("/api/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
    signal,
  });
  if (res.status === 401 || res.status === 403)
    throw new AccessDenied(
      "Access unavailable. Check your account and sign in with MFA.",
    );
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "tab" in command && command.tab === "support"
          ? "This ticket changed or was closed. Refresh to see the latest conversation."
          : "Record changed. Refresh before retrying."
        : res.status === 429
          ? "Too many requests. Try again later."
          : "Request failed. Refresh to check the current record.",
    );
  return res.json();
}
