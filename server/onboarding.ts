import { hosted } from "@/lib/env";
import "server-only";
import sharp from "sharp";
import type postgres from "postgres";
import type { Setup } from "@/lib/onboarding";

export function appPreview() {
  return (
    process.env.APP_ENV === "staging" &&
    process.env.GYMOS_PREVIEW_SCOPE === "app"
  );
}

export function accountsHost() {
  return appPreview()
    ? new URL(process.env.APP_ORIGIN!).hostname
    : "accounts." + gymBase();
}

export function gymBase() {
  if (!hosted()) return "localhost";
  const base = process.env.GYMOS_BASE_HOST;
  if (
    !base ||
    !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(base) ||
    process.env.GYMOS_PLATFORM_HOST !== "admin." + base
  )
    throw new Error("Invalid gym domain");
  return base;
}

export async function normalizeLogo(value: string, photo = false) {
  const bytes = Buffer.from(value, "base64");
  if (
    bytes.length > (photo ? 1012500 : 262144) ||
    !(
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
      bytes.subarray(0, 3).toString("hex") === "ffd8ff"
    )
  )
    throw new Error("Invalid image");
  const image = await sharp(bytes, {
    limitInputPixels: 4096000,
    failOn: "warning",
  })
    .rotate()
    .resize(photo ? 1440 : 192, photo ? 960 : 192, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer();
  if (image.length > (photo ? 300000 : 65536))
    throw new Error("Image too large");
  return image.toString("base64");
}

export async function setup(
  tx: postgres.TransactionSql,
  cmd = "read",
  payload: Record<string, string | number> = {},
) {
  const [row] =
    await tx`select gymos.owner_setup(${cmd},${tx.json(payload)},${gymBase()}) as setup`;
  const result = row?.setup as Setup | null;
  if (appPreview() && result?.domain) {
    const [alias] = await tx`select gymos.preview_gym_host() as hostname`;
    return { ...result, domain: alias!.hostname };
  }
  return result;
}
