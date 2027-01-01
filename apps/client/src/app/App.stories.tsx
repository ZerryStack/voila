import { Routes } from "#app/Routes";
import { Shell } from "#app/Shell";
import { AccessGate } from "#features/access";
import { ToastList } from "#shared/ui";
import preview from "#storybook/preview";
import { BUSY_YEAR, COUNTED, FINISHED, IN_PROGRESS, MockApi, SOMEDAY } from "#testing";

/** Every screen, as it looks inside the whole app. */
const meta = preview.meta({
  title: "App/Screens",
  render: () => (
    <>
      <ToastList />
      <AccessGate>
        <Shell>
          <Routes />
        </Shell>
      </AccessGate>
    </>
  ),
});

const desktop = { viewport: { value: "desktop" } };

export const Home = meta.story({});
export const HomeTablet = meta.story({ globals: { viewport: { value: "tablet" } } });
export const HomeDesktop = meta.story({ globals: desktop });
export const HomeFirstRun = meta.story({ beforeEach: ({ msw }) => msw.use(MockApi.get("/goals", [])) });
export const HomeFirstRunDesktop = meta.story({
  globals: desktop,
  beforeEach: ({ msw }) => msw.use(MockApi.get("/goals", [])),
});
export const HomeBusyYear = meta.story({ beforeEach: ({ msw }) => msw.use(MockApi.get("/goals", BUSY_YEAR)) });
export const HomeBusyYearDesktop = meta.story({
  globals: desktop,
  beforeEach: ({ msw }) => msw.use(MockApi.get("/goals", BUSY_YEAR)),
});
export const AddGoal = meta.story({ parameters: { route: "/goals/new" } });
export const GoalInProgress = meta.story({ parameters: { route: `/goals/${IN_PROGRESS.id}` } });
export const GoalFinished = meta.story({ parameters: { route: `/goals/${FINISHED.id}` } });
export const GoalCounted = meta.story({ parameters: { route: `/goals/${COUNTED.id}` } });
export const GoalSomeday = meta.story({ parameters: { route: `/goals/${SOMEDAY.id}` } });
export const GoalMissing = meta.story({ parameters: { route: "/goals/404" } });
export const EditGoal = meta.story({ parameters: { route: `/goals/${IN_PROGRESS.id}/edit` } });
export const MarkDone = meta.story({ parameters: { route: `/goals/${IN_PROGRESS.id}/finish` } });
export const TimelineScreen = meta.story({ parameters: { route: "/timeline" } });
export const TimelineDesktop = meta.story({ globals: desktop, parameters: { route: "/timeline" } });
export const YearScreen = meta.story({ parameters: { route: "/year/2026" } });
export const YearDesktop = meta.story({ globals: desktop, parameters: { route: "/year/2026" } });
export const YearEmpty = meta.story({
  parameters: { route: "/year/2026" },
  beforeEach: ({ msw }) => msw.use(MockApi.get("/goals", [])),
});
export const SettingsScreen = meta.story({ parameters: { route: "/settings" } });
export const SettingsDesktop = meta.story({ globals: desktop, parameters: { route: "/settings" } });
export const ServerFailed = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.offline("/goals")),
});
export const SessionEnded = meta.story({
  parameters: { route: "/settings" },
  beforeEach: ({ msw }) => msw.use(MockApi.signOut("put", "/settings")),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByLabelText("1 day"));
    await canvas.findByRole("button", { name: "Unlock with Face ID" });
  },
});
export const Locked = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.get("/access", { state: "locked", locksAt: null })),
});
