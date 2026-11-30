import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The browser only ever talks to /api. In development and preview, Vite
// forwards /api to the FastAPI backend, so requests stay same-origin and the
// backend needs no CORS setting.
const API_TARGET = "http://127.0.0.1:8000";
const apiProxy = { "/api": { target: API_TARGET, changeOrigin: false } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy: apiProxy },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy: apiProxy },
  build: { outDir: "dist", sourcemap: false },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    // Vitest stubs CSS by default (an `?raw` import would be ""). Process only
    // the token stylesheet, so tokens.test.ts reads the real file.
    css: { include: [/src\/styles\/index\.css/] },
  },
});
