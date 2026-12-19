import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export type BadgeVariant = "accent" | "neutral" | "error" | "mono";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  withDot?: boolean;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  accent: "bg-room-accent-soft text-room-accent border border-transparent",
  neutral:
    "bg-surface-container-low text-on-surface-variant border border-outline-variant",
  error: "bg-error-container text-on-error-container border border-transparent",
  mono: "bg-surface-container-low text-on-surface border border-outline-variant font-mono tabular-nums",
};

export const Badge = ({
  variant = "neutral",
  withDot = false,
  className,
  children,
  ...props
}: BadgeProps) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none",
      VARIANT_CLASSES[variant],
      className
    )}
    {...props}
  >
    {withDot ? (
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full bg-current shrink-0"
      />
    ) : null}
    {children}
  </span>
);
