"use client";

import { Button } from "@/components/ui/button";

/** Bottom-sheet confirmation — used only where confirm beats undo. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[60] flex items-end justify-center"
    >
      <button
        aria-label="Cancel"
        className="absolute inset-0 bg-black/40"
        onClick={onCancel}
      />
      <div className="bg-background relative mx-auto mb-[env(safe-area-inset-bottom)] w-full max-w-md rounded-t-2xl p-6 pb-8 shadow-xl">
        <h2 className="text-lg font-bold">{title}</h2>
        {description && (
          <p className="text-muted-foreground mt-1 text-sm">{description}</p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          <Button
            variant="destructive"
            size="lg"
            className="h-12"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          <Button variant="ghost" size="lg" className="h-12" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
