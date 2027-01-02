import type { StorybookConfig } from "@storybook/react-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { mergeConfig } from "vite";

export default {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  core: {
    disableTelemetry: true,
    builder: { name: "@storybook/builder-vite", options: { viteConfigPath: ".storybook/vite.config.ts" } },
  },
  // MSW's service worker. It is only ever served here, never by the real site.
  staticDirs: ["./public"],
  viteFinal: (config) =>
    mergeConfig(config, { css: { transformer: "lightningcss" }, plugins: [react(), tailwindcss()] }),
} satisfies StorybookConfig;
