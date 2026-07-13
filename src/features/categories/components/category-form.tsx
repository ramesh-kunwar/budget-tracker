"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/lib/haptics";
import { ApiError } from "@/lib/api-client";
import type { Category } from "../api";
import { useCreateCategory, useUpdateCategory } from "../hooks";

const COLORS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#0ea5e9",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#78716c",
  "#64748b",
];

const ICONS = [
  "utensils",
  "coffee",
  "shopping-basket",
  "shopping-bag",
  "bus",
  "car",
  "fuel",
  "home",
  "receipt",
  "zap",
  "wifi",
  "smartphone",
  "heart-pulse",
  "pill",
  "clapperboard",
  "gamepad-2",
  "gift",
  "plane",
  "book-open",
  "dumbbell",
  "shirt",
  "scissors",
  "banknote",
  "coins",
  "briefcase",
  "trending-up",
];

export function CategoryForm({
  category,
  defaultType,
  onDone,
}: {
  category?: Category;
  defaultType: "income" | "expense";
  onDone: () => void;
}) {
  const haptic = useHaptics();
  const create = useCreateCategory();
  const update = useUpdateCategory();

  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState(category?.type ?? defaultType);
  const [color, setColor] = useState(category?.color ?? COLORS[6]);
  const [icon, setIcon] = useState(category?.icon ?? ICONS[0]);
  const [error, setError] = useState<string | null>(null);

  const busy = create.isPending || update.isPending;

  async function save() {
    setError(null);
    try {
      if (category) {
        await update.mutateAsync({
          id: category.id,
          input: { name: name.trim(), color, icon },
        });
      } else {
        await create.mutateAsync({ name: name.trim(), type, color, icon });
      }
      haptic("success");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save category");
      haptic("warning");
    }
  }

  return (
    <div className="bg-card shadow-card flex flex-col gap-4 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${color}1f` }}
        >
          <CategoryIcon icon={icon} className="size-5" style={{ color }} />
        </span>
        <Input
          placeholder="Category name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      {/* Type is fixed once created — history depends on it */}
      {!category && (
        <div className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                "h-10 rounded-xl text-xs font-semibold capitalize transition-all",
                type === t
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Color"
      >
        {COLORS.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={color === c}
            aria-label={c}
            onClick={() => setColor(c)}
            className={cn(
              "size-9 rounded-full transition-transform active:scale-90",
              color === c &&
                "ring-primary ring-offset-card ring-2 ring-offset-2",
            )}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      <div
        className="grid grid-cols-8 gap-1.5"
        role="radiogroup"
        aria-label="Icon"
      >
        {ICONS.map((i) => (
          <button
            key={i}
            role="radio"
            aria-checked={icon === i}
            aria-label={i}
            onClick={() => setIcon(i)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl transition-colors active:scale-90",
              icon === i
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted text-muted-foreground",
            )}
          >
            <CategoryIcon icon={i} className="size-4" />
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm font-medium">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          className="h-12 flex-1"
          onClick={save}
          disabled={busy || !name.trim()}
        >
          {category ? "Save" : "Create"}
        </Button>
        <Button variant="ghost" className="h-12" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
