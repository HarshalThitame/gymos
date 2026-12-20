import { access } from "@/server/access";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    return await access(request);
  } catch {
    return Response.json(
      { error: "Access denied" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
}
