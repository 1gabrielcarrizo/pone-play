"use client";

import { History, RotateCcw } from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";

interface HostRecentPlayedCardProps {
  items: QueueItem[];
  onRequeue: (itemId: string) => void;
}

export const HostRecentPlayedCard = ({
  items,
  onRequeue,
}: HostRecentPlayedCardProps) => {
  if (items.length === 0) {
    return null;
  }

  return (
    <Card tone="low" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center gap-2">
        <History
          className="w-4 h-4 text-on-surface-variant"
          aria-hidden="true"
        />
        <h2 className="font-headline text-sm font-semibold text-on-surface">
          Reproducidas recientemente
        </h2>
      </div>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-2 text-xs py-1 border-b border-outline-variant/60 last:border-0"
          >
            <span className="text-on-surface-variant truncate">
              <strong className="text-on-surface">{item.title}</strong> —{" "}
              {item.artist}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onRequeue(item.id)}
              aria-label={`Volver a poner ${item.title} en cola`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-room-accent" />
              <span>Repetir</span>
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
};
