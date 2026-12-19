import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export type CardTone = "surface" | "low" | "elevated";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
}

const TONE_CLASSES: Record<CardTone, string> = {
  surface: "bg-surface border border-outline-variant",
  low: "bg-surface-container-low border border-outline-variant",
  elevated: "bg-surface-container border border-outline-variant",
};

export const Card = ({
  tone = "surface",
  className,
  children,
  ...props
}: CardProps) => (
  <div
    className={cn("rounded-lg p-gutter-md sm:p-gutter-lg", TONE_CLASSES[tone], className)}
    {...props}
  >
    {children}
  </div>
);
