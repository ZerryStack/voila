import { Button, Field, SegmentedControl, Stone, TextArea, TextInput } from "#shared/ui";
import preview from "#storybook/preview";

const AREAS = ["bg-health", "bg-learning", "bg-home", "bg-money", "bg-work", "bg-life"];

/** The design system on one page. */
const meta = preview.meta({
  title: "Design system",
  render: () => (
    <div className="flex flex-col gap-6 p-6">
      <div className="grid grid-cols-3 gap-2">
        {AREAS.map((color, index) => (
          <Stone key={color} shape={index % 2 ? "b" : "a"} className={`h-12 ${color}`} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button>Primary</Button>
        <Button kind="outline">Outline</Button>
        <Button disabled>Busy</Button>
        <Button kind="quiet">Quiet</Button>
        <Button kind="danger">Danger</Button>
      </div>
      <SegmentedControl
        label="Lock again after"
        value="b"
        onChange={() => {}}
        options={[
          { value: "a", label: "15 min" },
          { value: "b", label: "1 hour" },
        ]}
      />
      <Field label="A field">
        <TextInput defaultValue="Something typed" />
      </Field>
      <Field label="A longer one">
        <TextArea placeholder="Optional" />
      </Field>
    </div>
  ),
});

export const Everything = meta.story({});
