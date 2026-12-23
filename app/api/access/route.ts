import { accessFailure } from "@/lib/access-errors";
import { access } from "@/server/access";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  let response: Response;
  try {
    response = await access(request);
  } catch (error) {
    const [status, message] = accessFailure(error);
    response = Response.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!response.ok) {
    const id = crypto.randomUUID();
    response.headers.set("X-Request-Id", id);
    if (response.status >= 500)
      console.error("access.unavailable", { id, status: response.status });
  }
  return response;
}
