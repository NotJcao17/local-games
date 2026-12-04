import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { apiMiddleware, openStore } from "./server/node-adapter.mjs";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "ronda-api",
      configureServer(server) { server.middlewares.use(apiMiddleware(openStore())); },
    },
  ],
  build: { outDir: "dist/client", target: "es2022" },
});
