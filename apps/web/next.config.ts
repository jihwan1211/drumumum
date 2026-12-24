import path from "node:path";
import type { NextConfig } from "next";
export default {
  ...(process.env.NODE_ENV === "development"
    ? {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: "http://127.0.0.1:8787/api/:path*",
            },
          ];
        },
      }
    : { output: "export" as const }),
  devIndicators: false,
  turbopack: { root: path.resolve(__dirname, "../..") },
} satisfies NextConfig;
