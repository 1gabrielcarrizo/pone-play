import { Music2 } from "lucide-react";
import { cn } from "@/shared/lib/cn";

interface TrackCoverProps {
  src: string | null | undefined;
  title: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "w-10 h-10 rounded-sm", icon: "w-4 h-4" },
  md: { box: "w-11 h-11 rounded-sm", icon: "w-4 h-4" },
  lg: { box: "w-12 h-12 rounded-md", icon: "w-5 h-5" },
} as const;

export const TrackCover = ({
  src,
  title,
  size = "md",
  className,
}: TrackCoverProps) => {
  const styles = SIZE_MAP[size];

  return (
    <div
      className={cn(
        "overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0",
        styles.box,
        className
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={`Portada de ${title}`}
          className="w-full h-full object-cover"
        />
      ) : (
        <Music2
          className={cn("text-on-surface-variant", styles.icon)}
          aria-hidden="true"
        />
      )}
    </div>
  );
};
