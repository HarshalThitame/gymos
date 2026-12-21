import sharp from "sharp";
import { requireGym } from "@/server/portal-host";
export async function GET(req: Request) {
  await requireGym();
  const size = new URL(req.url).searchParams.get("size");
  if (size !== "192" && size !== "512")
    return new Response(null, { status: 400 });
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#103c39"/><path d="M98 256H414M146 188V324M366 188V324M98 224V288M414 224V288" stroke="#7df0ce" stroke-width="36" stroke-linecap="round"/></svg>';
  const png = await sharp(Buffer.from(svg))
    .resize(Number(size))
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
