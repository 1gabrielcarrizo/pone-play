"use client";

import { ThumbsUp } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatVoteCount } from "@/shared/lib/format";

interface VoteButtonProps {
  hasVoted: boolean;
  voteCount: number;
  trackTitle: string;
  onClick: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
}

export const VoteButton = ({
  hasVoted,
  voteCount,
  trackTitle,
  onClick,
  disabled = false,
  size = "sm",
}: VoteButtonProps) => {
  const isMedium = size === "md";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.currentTarget.blur();
        onClick();
      }}
      aria-pressed={hasVoted}
      aria-label={
        hasVoted ? `Quitar voto a ${trackTitle}` : `Votar por ${trackTitle}`
      }
      className={cn(
        "shrink-0 border inline-flex items-center justify-center gap-1.5 font-mono font-semibold tabular-nums transition-all duration-120 cursor-pointer active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed",
        isMedium
          ? "min-h-11 min-w-[68px] px-3 rounded-md text-sm"
          : "min-h-9 min-w-[60px] px-2.5 rounded-full text-xs",
        hasVoted
          ? "bg-room-accent text-room-on-accent border-room-accent"
          : "bg-surface text-on-surface border-outline-variant hover:border-room-accent/60 hover:bg-surface-container"
      )}
    >
      <ThumbsUp
        className={cn(
          isMedium ? "w-4 h-4" : "w-3.5 h-3.5",
          hasVoted ? "fill-current" : "text-room-accent"
        )}
        aria-hidden="true"
      />
      <span>{formatVoteCount(voteCount)}</span>
    </button>
  );
};
