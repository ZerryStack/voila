import { cn } from "#shared/lib";

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export const SegmentedControl = <T extends string>({ label, value, options, onChange }: Props<T>) => (
  <fieldset className="flex gap-1 rounded-2xl bg-fog p-1">
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label
        key={option.value}
        className={cn(
          "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl px-2 text-center font-semibold text-base has-focus-visible:outline-3 has-focus-visible:outline-edge",
          option.value === value && "bg-pine text-white",
        )}
      >
        <input
          type="radio"
          className="sr-only"
          name={label}
          checked={option.value === value}
          onChange={() => onChange(option.value)}
        />
        {option.label}
      </label>
    ))}
  </fieldset>
);
