import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const server = {
  port: Number(process.env.WEB_PORT ?? 5173),
  strictPort: true,
  proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 8888}` },
};

/** What Netlify sends with every page, so `preview` and the browser tests run under the same content policy. */
const headers = () => {
  const toml = readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8");
  const pairs = [...(toml.split("[headers.values]")[1] ?? "").matchAll(/^\s*([\w-]+) = "(.*)"$/gm)];
  const all = Object.fromEntries(pairs.map(([, name, value]) => [name, value]));
  delete all["Strict-Transport-Security"]; // Only means something over https.
  return all as Record<string, string>;
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src/service-worker",
      filename: "sw.js",
      // The manifest is in public/, and main.tsx registers the worker.
      manifest: false,
      injectRegister: false,
      injectManifest: { globPatterns: ["**/*.{html,js,css,woff2,png,svg,webmanifest}"] },
    }),
  ],
  css: { transformer: "lightningcss" },
  // The content policy allows fonts from this site only, so even the small ones must stay files.
  build: { assetsInlineLimit: 0 },
  server,
  preview: { ...server, headers: headers() },
});
