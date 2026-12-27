import { requireGym } from "@/server/portal-host";
export async function GET() {
  await requireGym();
  return Response.json(
    {
      id: "/me/pass",
      name: "GYMCREST Member",
      short_name: "GYMCREST",
      scope: "/me/",
      start_url: "/me/pass",
      display: "standalone",
      background_color: "#f5f7fa",
      theme_color: "#103c39",
      icons: [192, 512].map((n) => ({
        src: "/me/icon?size=" + n,
        sizes: n + "x" + n,
        type: "image/png",
      })),
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "no-store",
      },
    },
  );
}
