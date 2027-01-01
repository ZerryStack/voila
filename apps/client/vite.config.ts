import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The content policy allows fonts from this site only, so even the small ones must stay files.
  build: { assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true, proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 8888}` } },
  preview: { port: 5173, strictPort: true, proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 8888}` } },
});
