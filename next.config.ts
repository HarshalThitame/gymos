import type { NextConfig } from "next";
import { deploymentMode } from "./lib/env";

const mode = deploymentMode(process.env);
const demo = mode === "demo";
const config: NextConfig = {
  poweredByHeader: false,
  // Only opt-in sample pages can ship on the public demo target.
  ...(demo ? { output: "export" as const } : {}),
  pageExtensions: demo
    ? ["demo.tsx"]
    : mode === "webhook"
      ? ["hook.ts"]
      : ["tsx", "ts"],
};
export default config;
