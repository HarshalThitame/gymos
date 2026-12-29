import { deskFetch } from "@/components/ui/desk-navigation";
export async function request(branch: string, command: object, signal?: AbortSignal) {
  const response = await deskFetch({
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "contracts", branch, command }),
  });
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "Schedule changed or start date conflicts. Refresh and check the latest period."
        : response.status === 404
          ? "No active member found for this number."
          : response.status === 400
            ? "Check the plan, dates and required fields."
            : response.status === 429
              ? "Too many requests. Please try later."
              : "Check your sign-in, branch access and trial.",
    );
  return response.json();
}
