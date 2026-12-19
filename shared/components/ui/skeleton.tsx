import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export const Skeleton = ({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div
    aria-hidden="true"
    className={cn(
      "animate-pulse rounded-md bg-surface-container-high/70",
      className
    )}
    {...props}
  />
);
