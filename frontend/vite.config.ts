import { BUSINESS_TIME_ZONE } from "../backend/src/config/calendar";
import type { IncomingMessage } from "node:http";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";

// O Vite compara a URL inteira, incluindo a query string. A navegação HTML é tratada por bypass.
const API_PATH = /^\/(?:ideas(?:\/[^/?]+)?|health)\/?(?:\?.*)?$/;

function bypass(req: IncomingMessage): string | undefined {
  const pathname = req.url?.split("?")[0];
  if (pathname === "/health" || pathname === "/health/") return undefined;

  const isNavigation = (req.method === "GET" || req.method === "HEAD")
    && req.headers.accept?.toLowerCase().includes("text/html");
  return isNavigation ? "/index.html" : undefined;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "DMAIS_");
  const target =
    process.env.DMAIS_BACKEND_URL ??
    env.DMAIS_BACKEND_URL ??
    "http://127.0.0.1:3000";

  const proxy: Record<string, ProxyOptions> = {
    [API_PATH.source]: {
      target,
      changeOrigin: false,
      bypass,
    },
  };

  return {
    define: { "import.meta.env.BUSINESS_TIME_ZONE": JSON.stringify(BUSINESS_TIME_ZONE) },
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
