import { crestIcon } from "@/lib/crest";
import sharp from "sharp";
import { requireGym } from "@/server/portal-host";
export async function GET(req: Request) {
  await requireGym();
  const size = new URL(req.url).searchParams.get("size");
  if (size !== "192" && size !== "512")
    return new Response(null, { status: 400 });
  const png = await sharp(Buffer.from(crestIcon))
    .resize(Number(size))
    .png()
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
