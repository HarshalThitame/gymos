import type { NextConfig } from "next";
import { deploymentMode } from "./lib/env";

const config: NextConfig = {
  poweredByHeader: false,
  // Only opt-in sample pages can ship on the public demo target.
  pageExtensions: deploymentMode(process.env) === "demo" ? ["demo.tsx"] : ["tsx", "ts"],
};
export default config;
