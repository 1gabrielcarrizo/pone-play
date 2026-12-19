import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "icon";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-room-accent text-room-on-accent hover:opacity-90 border border-transparent font-semibold",
  secondary:
    "bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container font-semibold",
  ghost:
    "bg-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent font-medium",
  danger:
    "bg-error-container text-on-error-container border border-transparent hover:opacity-90 font-semibold",
  icon: "bg-surface border border-outline-variant text-on-surface hover:bg-surface-container",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-xs rounded-sm",
  md: "min-h-11 px-4 py-2.5 text-sm rounded-md",
  lg: "min-h-12 px-5 py-3 text-base rounded-md",
};

export const Button = ({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) => {
  const isIcon = variant === "icon";

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-all duration-120 ease-out cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-room-accent",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        VARIANT_CLASSES[variant],
        isIcon ? "w-11 h-11 p-0 rounded-md shrink-0" : SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};
