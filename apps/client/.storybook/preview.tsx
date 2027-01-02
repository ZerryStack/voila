import "#styles/app.css";
import { definePreview } from "@storybook/react-vite";
import { QueryClientProvider } from "@tanstack/react-query";
import addonMsw from "msw-storybook-addon";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { Connection, Memory, queryClient } from "#shared/api";
import { DeviceStore } from "#shared/device-store";
import { Clock } from "#shared/lib";
import { Toasts } from "#shared/toast";
import { apiHandlers, TODAY } from "#testing";

/** Shown by the toolbar, and used by scripts/screenshots.ts. */
const viewports = {
  phone: { name: "Phone", styles: { width: "390px", height: "844px" } },
  tablet: { name: "Tablet", styles: { width: "834px", height: "1112px" } },
  desktop: { name: "Desktop", styles: { width: "1280px", height: "860px" } },
};

const preview = definePreview({
  addons: [addonMsw()],
  parameters: { layout: "fullscreen", viewport: { options: viewports }, route: "/" },
  initialGlobals: { viewport: { value: "phone" } },
  beforeEach: async ({ msw }) => {
    Clock.freeze(TODAY);
    msw.use(...apiHandlers());
    Connection.setReachable(true);
    Connection.setSession(true);
    Memory.forget();
    localStorage.clear();
    await DeviceStore.wipe();

    queryClient.clear();
    Toasts.clear();
  },
  decorators: [
    (Story, { parameters }) => (
      <QueryClientProvider client={queryClient}>
        <Router hook={memoryLocation({ path: parameters.route }).hook}>
          <Story />
        </Router>
      </QueryClientProvider>
    ),
  ],
});

export default preview;
