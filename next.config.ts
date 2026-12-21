import type { NextConfig } from "next";
import { deploymentMode } from "./lib/env";

const demo = deploymentMode(process.env) === "demo";
const config: NextConfig = {
  poweredByHeader: false,
  // Only opt-in sample pages can ship on the public demo target.
  ...(demo ? { output: "export" as const } : {}),
  pageExtensions: demo ? ["demo.tsx"] : ["tsx", "ts"],
};
export default config;
