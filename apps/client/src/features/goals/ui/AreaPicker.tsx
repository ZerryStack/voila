import type { Area } from "@voila/types";
import { AreaInfo } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";

export const AreaPicker = ({ value, onChange }: { value: Area; onChange: (area: Area) => void }) => {
  const t = useT(strings);
  return (
    <fieldset>
      <legend className="mb-2.5 font-semibold text-base">{t("form.area")}</legend>
      <div className="grid grid-cols-3 gap-2.5">
        {AreaInfo.all.map((area, index) => (
          <label
            key={area}
            className={cn(
              "flex h-12 cursor-pointer items-center justify-center border-3 border-transparent font-semibold text-base has-focus-visible:outline-3 has-focus-visible:outline-edge",
              index % 2 ? "rounded-stone-b" : "rounded-stone-a",
              AreaInfo.color(area),
              area === value && "border-ink",
            )}
          >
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
