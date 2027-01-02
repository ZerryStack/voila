import type { Area } from "@voila/types";
import { AreaInfo } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import styles from "#features/goals/ui/AreaPicker.module.css";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";

export const AreaPicker = ({ value, onChange }: { value: Area; onChange: (area: Area) => void }) => {
  const t = useT(strings);
  return (
    <fieldset>
      <legend className="mb-2.5 font-semibold text-base">{t("form.area")}</legend>
      <div className="grid grid-cols-3 gap-2.5">
        {AreaInfo.all.map((area) => (
          <label key={area} className={cn(styles.area, area === value && styles.chosen, AreaInfo.color(area))}>
            <input
              type="radio"
              name="area"
              className="sr-only"
              checked={area === value}
              onChange={() => onChange(area)}
            />
            {AreaInfo.label(area)}
          </label>
        ))}
      </div>
    </fieldset>
  );
};
