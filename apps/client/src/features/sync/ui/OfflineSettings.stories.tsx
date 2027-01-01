import { OfflineSettings } from "#features/sync/ui/OfflineSettings";
import preview from "#storybook/preview";

const meta = preview.meta({
  component: OfflineSettings,
  decorators: [
    (Story) => (
      <div className="p-6">
        <Story />
      </div>
    ),
  ],
});

export const Kept = meta.story({ args: { kept: true } });
export const NotKept = meta.story({ args: { kept: false } });
