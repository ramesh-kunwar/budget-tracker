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
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
      />
      <div className="bg-card shadow-float relative mx-auto mb-[env(safe-area-inset-bottom)] w-full max-w-md rounded-t-3xl p-6 pb-8">
        <div className="bg-border mx-auto mb-4 h-1 w-10 rounded-full" />
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {description && (
          <p className="text-muted-foreground mt-1.5 text-sm">{description}</p>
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
