import type { Photo } from "@voila/types";
import { useState } from "react";
import { PhotoFiles } from "#features/goals/data";
import { PhotoInfo } from "#features/goals/domain";
import { strings } from "#features/goals/language";
import { useConnection } from "#shared/api";
import { useT } from "#shared/hooks";
import { cn } from "#shared/lib";

interface Props {
  photo: Photo;
  alt: string;
  className?: string;
  /** Leave room for a few words when it can't be shown. A thumbnail has none. */
  explain?: boolean;
}

const Picture = ({ photo, alt, className, explain = false }: Props) => {
  const t = useT(strings);
  const [missing, setMissing] = useState(false);
  if (missing) {
    return (
      <span
        className={cn("flex items-center justify-center bg-fog p-3 text-center text-muted text-sm", className)}
        style={explain ? { aspectRatio: `${photo.width} / ${photo.height}` } : undefined}
      >
        {alt && <span className="sr-only">{alt}</span>}
        {explain && t("photos.unavailable")}
      </span>
    );
  }
  return (
    <img
      src={PhotoFiles.address(photo.id) ?? PhotoInfo.address(photo.id)}
      alt={alt}
      width={photo.width}
      height={photo.height}
      loading="lazy"
      onError={() => setMissing(true)}
      className={className}
    />
  );
};

/** A goal's photo: from this device while it waits to be sent, and from the server after that. */
export const GoalPhoto = (props: Props) => {
  const { reachable } = useConnection();
  // Tries again from scratch when the connection is back.
  return <Picture key={String(reachable)} {...props} />;
};
