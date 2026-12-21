import { access } from "@/server/access";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    return await access(request);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P0411")
      return Response.json(
        { error: "Preview capacity" },
        {
          status: 409,
          headers: { "Cache-Control": "no-store" },
        },
      );
    if (error instanceof Error && "code" in error && error.code === "P0422")
      return Response.json(
        { error: "Operation ineligible" },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    if (error instanceof Error && "code" in error && error.code === "P0404")
      return Response.json(
        { error: "Member unavailable" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "P0409" || error.code === "P0410")
    ) {
      return Response.json(
        { error: error.code === "P0410" ? "slug" : "revision" },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      { error: "Access denied" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
}
