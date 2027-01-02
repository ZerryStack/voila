import { cn } from "#shared/lib";
import styles from "#shared/ui/SegmentedControl.module.css";

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export const SegmentedControl = <T extends string>({ label, value, options, onChange }: Props<T>) => (
  <fieldset className={styles.options}>
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label key={option.value} className={cn(styles.option, option.value === value && styles.chosen)}>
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
