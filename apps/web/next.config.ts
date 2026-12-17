import type { NextConfig } from "next";
import path from "node:path";
export default {
  output: "export",
  devIndicators: false,
  turbopack: { root: path.resolve(__dirname, "../..") },
} satisfies NextConfig;
