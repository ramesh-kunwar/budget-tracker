"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** ~5s undo toast — undo beats confirm for the common case (§6.3). */
export function UndoToast({
  message,
  onUndo,
  onExpire,
  durationMs = 5000,
}: {
  message: string;
  onUndo: () => void;
  onExpire: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    const timer = setTimeout(onExpire, durationMs);
    return () => clearTimeout(timer);
  }, [onExpire, durationMs]);

  return (
    <div className="bg-foreground text-background shadow-float fixed bottom-[calc(6.25rem+env(safe-area-inset-bottom))] left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium">
      <span>{message}</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={onUndo}
        className="h-9 shrink-0 font-bold text-amber-400 hover:bg-white/10 hover:text-amber-300"
      >
        Undo
      </Button>
    </div>
  );
}
