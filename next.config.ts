import type { NextConfig } from "next";
import { validateEnvironment } from "./lib/env";

validateEnvironment(process.env);
const config: NextConfig = { poweredByHeader: false };
export default config;
