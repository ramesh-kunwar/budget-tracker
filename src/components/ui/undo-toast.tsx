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
    <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900">
      <span>{message}</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={onUndo}
        className="h-9 shrink-0 font-semibold text-amber-400 hover:text-amber-300 dark:text-amber-600"
      >
        Undo
      </Button>
    </div>
  );
}
